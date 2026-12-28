import tempfile
import threading
import unittest
import json
import http.client
from pathlib import Path
from unittest.mock import patch
from langchain_core.language_models.fake_chat_models import FakeListChatModel
from pydantic import ValidationError
import app
import engine


class RiskTests(unittest.TestCase):
    def setUp(self):
        self.sample = app.examples[0]["risks"][0].copy()

    def test_legacy_review(self):
        data = dict(source="Groq", risks=[self.sample])
        app.reviews.prepare(data)
        self.assertEqual(data["reviews"][0]["state"], "Unverified")
        app.reviews.update(data, dict(action="Reject"), 0, True)
        self.assertEqual(app.active_score(data), (None,0))
        app.reviews.update(data, dict(action="Restore"), 0, True)
        self.assertEqual(app.active_score(data), (20,1))
        self.assertEqual(app.reviews.counts(data), (1,0))
        app.reviews.update(data, dict(risk=dict(self.sample, impact=2), evidence="Reference"), 0, False)
        self.assertEqual(data["reviews"][0]["events"][-1]["changes"]["score"], [20,8])
        self.assertEqual(app.reviews.counts(data), (0,0))

    def test_bulk_updates(self):
        data=dict(source="Sample",risks=[self.sample.copy(),self.sample.copy()])
        for indices,changes in [([0,5],{"owner":"Test"}),([0,0],{"status":"Open"}),
                                ([0,1],{"status":"Invalid"}),([0,1],{"score":1})]:
            with self.assertRaises(ValueError):
                app.reviews.bulk_update(data,dict(indices=indices,changes=changes))
            self.assertEqual(data["risks"],[self.sample,self.sample])
        app.reviews.bulk_update(data,dict(indices=[0,1],changes=dict(status="Mitigated",owner="Team")))
        self.assertEqual(app.active_score(data),(None,0))
        for review in data["reviews"]:
            self.assertEqual(review["events"][0]["changes"]["owner"][1],"Team")

    def test_confidence(self):
        data=dict(source="Groq", origins=["Groq"], risks=[self.sample.copy()])
        app.reviews.prepare(data)
        r=data["reviews"][0]
        self.assertEqual(r["confidence"],"Unrated")
        for level in ["Medium","High","Invalid",3,None]:
            with self.assertRaises(ValueError):
                app.reviews.update(data,dict(risk=self.sample,confidence=level,evidence="  "),0,False)
        app.reviews.update(data,dict(risk=self.sample,confidence="High",evidence="Audit"),0,False)
        self.assertEqual(r["events"][-1]["changes"]["confidence"],["Unrated","High"])
        app.reviews.update(data,dict(action="Accept"),0,True)
        app.reviews.update(data,dict(risk=self.sample,confidence="Medium"),0,False)
        self.assertEqual(r["state"],"Accepted")
        app.reviews.bulk_update(data,dict(indices=[0],changes={"owner":"Review team"}))
        app.reviews.update(data,dict(action="Reject"),0,True)
        app.reviews.update(data,dict(action="Restore"),0,True)
        self.assertEqual(data["reviews"][0]["confidence"],"Medium")
        self.assertEqual(app.active_score(data),(20,1))

    def test_scores(self):
        for l in range(1, 6):
            for i in range(1, 6):
                n = l*i
                expected = next(label for maximum,label in [(4,"Low"),(9,"Moderate"),
                    (16,"High"),(25,"Critical")] if n <= maximum)
                r = engine.Risk(**dict(self.sample, likelihood=l, impact=i))
                self.assertEqual(engine.score(r), (n,expected))

    def test_invalid_ratings(self):
        for value in [0,6,True,"4",2.5]:
            with self.assertRaises(ValidationError):
                engine.Risk(**dict(self.sample, likelihood=value))

    def test_chain(self):
        model = FakeListChatModel(responses=["Test context",json.dumps({"risks":[self.sample]})])
        with patch.object(engine, "ChatGroq",return_value=model):
            context,risks,tokens = engine.analyze("Test scenario")
        self.assertEqual(context,"Test context")
        self.assertEqual(risks[0].model_dump(),self.sample)
        self.assertIsNone(tokens)

    def test_malformed_response(self):
        with patch.object(engine,"ChatGroq",return_value=FakeListChatModel(responses=["ok","invalid"])):
            with self.assertRaises(ValidationError):
                engine.analyze("Test")

    def test_active_average_and_rounding(self):
        data = {"risks": [dict(self.sample, likelihood=1, impact=i) for i in [2,3]]}
        self.assertEqual(app.active_score(data), (3,2))
        data["risks"][1]["status"] = "Mitigated"
        self.assertEqual(app.active_score(data), (2,1))
        data["risks"][0]["status"] = "Mitigated"
        self.assertEqual(app.active_score(data), (None,0))

    def test_report_uses_active_risks(self):
        data = {"risks":[dict(self.sample,status="Mitigated",title="Closed risk"),
                         dict(self.sample,impact=2,title="Open risk")]}
        result = app.priority_summary(app.present(data)["risks"])
        self.assertIn("Open risk", result)
        self.assertNotIn("Closed risk", result)
        self.assertNotIn("score", data["risks"][0])
        data["risks"][1]["status"] = "Mitigated"
        self.assertIn("no active score", app.priority_summary(app.present(data)["risks"]))

    def test_local_roundtrip(self):
        with tempfile.TemporaryDirectory() as td, patch.object(app,"DB",Path(td)/"test.db"):
            app.init()
            with app.ThreadingHTTPServer(("127.0.0.1",0),app.Handler) as server:
                thread = threading.Thread(target=server.serve_forever,daemon=True)
                thread.start()
                def request(url,body=None,expected=200):
                    conn = http.client.HTTPConnection(*server.server_address)
                    conn.request("POST" if body else "GET",url,json.dumps(body) if body else None,
                        {"Host":"127.0.0.1:8765","Content-Type":"application/json"})
                    response = conn.getresponse()
                    value = response.read()
                    conn.close()
                    self.assertEqual(response.status,expected)
                    if expected != 200:
                        return
                    return value if url.startswith("/pdf") else json.loads(value)
                try:
                    request("/.env",expected=404)
                    request("/pdf/999",expected=404)
                    request("/new",dict(title=" ",scenario="Test",ai=False),400)
                    with patch.dict("os.environ",GROQ_API_KEY=""):
                        request("/new",dict(title="No key",scenario="Test",ai=True),400)
                    self.assertEqual(len(request("/data")["items"]),2)
                    i=request("/new",dict(title="Demo",scenario="Test",ai=False))["id"]
                    request("/risk",dict(id=i,index=-2,risk=self.sample),400)
                    request("/risk",dict(id=i,index=-1,risk=dict(self.sample,impact=7)),400)
                    request("/risk",dict(id=i,index=-1,risk=self.sample))
                    request("/risk",dict(id=i,index=0,risk=dict(self.sample,status="In progress")))
                    request("/risk",dict(id=i,index=0,risk=dict(self.sample,impact=1,status="Mitigated")))
                    request("/review",dict(id=i,index=0,action="Reject",revision=0),409)
                    request("/review",dict(id=i,index=0,action="Reject",revision=3),400)
                    app.init()
                    history=request("/data")["items"][-1]["history"]
                    self.assertEqual(request("/data")["items"][-1]["origins"], ["Manual"])
                    self.assertEqual([(h["value"],h["active"]) for h in history],
                                     [(None,0),(20,1),(None,0)])
                    risk=request("/data")["items"][-1]["risks"][0]
                    self.assertEqual((risk["status"],risk["score"]),("Mitigated",4))
                    self.assertTrue(request("/pdf/"+str(i)).startswith(b"%PDF"))
                finally:
                    server.shutdown()
