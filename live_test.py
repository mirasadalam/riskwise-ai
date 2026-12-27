"""Exercise the real app with a disposable database and a synthetic scenario."""
import http.client
import json
import tempfile
import threading
from pathlib import Path
import app


def run():
    with tempfile.TemporaryDirectory() as folder:
        app.DB = Path(folder) / "test.db"
        app.init()
        with app.ThreadingHTTPServer(("127.0.0.1", 0), app.Handler) as server:
            app.PORT = server.server_port
            threading.Thread(target=server.serve_forever, daemon=True).start()
            def request(path, body=None):
                conn = http.client.HTTPConnection(*server.server_address, timeout=200)
                conn.request("POST" if body else "GET", path, json.dumps(body) if body else None,
                             {"Content-Type":"application/json"})
                res = conn.getresponse()
                raw = res.read()
                conn.close()
                assert res.status == 200, res.status
                return raw if path.startswith("/pdf") else json.loads(raw)
            try:
                assert request("/data")["ai"], "Missing credential"
                i = request("/new", {"title":"Fictional logistics pilot", "ai":True,
                    "scenario":"A fictional courier is launching same-day delivery in two cities with a single routing vendor and 20 drivers."})["id"]
                result = next(r for r in request("/data")["items"] if r["id"] == i)
                assert result["source"] == "Groq" and result["context"].strip()
                assert 5 <= len(result["risks"]) <= 8
                for r in result["risks"]:
                    n = r["likelihood"] * r["impact"]
                    assert r["score"] == n and r["level"] == next(level for maxval,level in
                        [(4,"Low"),(9,"Moderate"),(16,"High"),(25,"Critical")] if n <= maxval)
                pdf = request(f"/pdf/{i}")
                assert pdf.startswith(b"%PDF") and pdf.rstrip().endswith(b"%%EOF")
                print("Validated risks:",len(result["risks"]),"tokens:",result["tokens"],"PDF bytes:",len(pdf))
            finally:
                server.shutdown()


if __name__ == "__main__":
    run()
