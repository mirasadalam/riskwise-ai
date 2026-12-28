"""Loopback-only, single-user dashboard with an explicit asset allowlist."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from contextlib import closing
from xml.sax.saxutils import escape
import json
import os
import sqlite3
import io
from dotenv import load_dotenv
from reportlab.platypus import SimpleDocTemplate, Paragraph, KeepTogether, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from samples import examples
import reviews
from engine import Risk, analyze, score

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")
DB = ROOT / "riskwise.db"
PORT = 8765


def active_score(data):
    active = [r["likelihood"] * r["impact"] for r in data["risks"]
              if r.get("status") != "Mitigated"]
    n = len(active)
    overall = (2 * sum(active) + n) // (2 * n) if n else None
    return overall, n


def snapshot(db, report_id, data):
    overall, n = active_score(data)
    critical, high = reviews.counts(data)
    last = db.execute("SELECT value,active,critical,high FROM history WHERE report_id=? ORDER BY id DESC LIMIT 1",
                      (report_id,)).fetchone()
    values = overall, n, critical, high
    if last != values:
        db.execute("INSERT INTO history(report_id,value,active,critical,high) VALUES(?,?,?,?,?)",
                   (report_id, *values))


def init():
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY, body TEXT)")
        if not db.execute("SELECT COUNT(*) FROM reports").fetchone()[0]:
            db.executemany("INSERT INTO reports(body) VALUES (?)", [(json.dumps(x),) for x in examples])
        db.execute("""CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY, report_id INTEGER, value INTEGER, active INTEGER,
            recorded TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))""")
        columns = {row[1] for row in db.execute("PRAGMA table_info(history)")}
        for name in ("critical", "high"):
            if name not in columns:
                db.execute(f"ALTER TABLE history ADD COLUMN {name} INTEGER")
        db.execute("CREATE INDEX IF NOT EXISTS report_history ON history(report_id,id)")
        for i, body in db.execute("SELECT id, body FROM reports").fetchall():
            snapshot(db, i, json.loads(body))


def present(data):
    data = {**data, "risks": [dict(risk) for risk in data["risks"]]}
    reviews.prepare(data)
    for item in data["risks"]:
        item["score"], item["level"] = score(Risk.model_validate(item))
    return data


def priority_summary(risks):
    active = [r for r in risks if r["status"] != "Mitigated"]
    if not active:
        return "All recorded risks are mitigated. There is no active score."
    top = max(active, key=lambda r: (r["score"], r["impact"]))
    return f"Highest active risk: {top['title']}. Suggested action: {top['action']}"


def report(data):
    buf = io.BytesIO()
    styles = getSampleStyleSheet()
    font = Path("C:/Windows/Fonts/arial.ttf")
    if font.exists():
        pdfmetrics.registerFont(TTFont("Local", str(font)))
        for style in styles.byName.values():
            style.fontName = "Local"
    def p(text, style="BodyText"):
        return Paragraph(escape(str(text)), styles[style])
    risks = sorted(data["risks"], key=lambda x: (-x["score"], -x["impact"]))
    if not risks:
        raise ValueError("No risks")
    counts = [f"{sum(x['level']==level for x in risks)} {level.lower()}" for level in
              ("Critical","High","Moderate","Low")]
    total, n = active_score(data)
    summary = f"Overall risk {total}/25 from {n} active risks" if n else "No active risks"
    critical, high = reviews.counts(data)
    summary += f" · Active: {critical} critical, {high} high"
    origin = "AI-generated draft from Groq, subject to edits" if data["source"] == "Groq" else data["source"]+" assessment"
    styles["Heading3"].textColor = "#5b3acb"
    story = [p("RiskWise AI   /   "+origin,"Heading3"),
             p(data["title"],"Heading1"),p(summary,"Heading2"),p(priority_summary(risks)),
             p("All recorded risks: "+", ".join(counts)+"."),
             p("Source scenario","Heading3"),p(data["scenario"]),
             p("AI-generated context","Heading3") if data["context"] else Spacer(1,1),p(data["context"]),
             p("Risk register","Heading2"),
             p("Likelihood × impact. Low 1–4, moderate 5–9, high 10–16, critical 17–25. "
               "Ratings are estimates for human review. Status does not change the score.")]
    for r in risks:
        review = data["reviews"][next(i for i, item in enumerate(data["risks"]) if item is r)]
        story.append(KeepTogether([Spacer(1,10),p(f"{r['level']}   /   {r['title']}","Heading3"),
            p(f"{r['category']}   |   {r['likelihood']} × {r['impact']} = {r['score']}   |   {r['status']}"),
            p("Review: " + review["state"]) if review["state"] else Spacer(1,1),
            p("Evidence confidence: " + review["confidence"] + " (reviewer assessment of likelihood)"),
            p("Reviewer evidence: " + review["evidence"]) if review["evidence"] else Spacer(1,1),
            p(r["reason"]),p(r["owner"]+" — "+r["action"])]))
    def footer(canvas, doc):
        canvas.setFillColorRGB(.32,.38,.47)
        canvas.setFont("Helvetica",9)
        canvas.drawString(72,38,"RiskWise AI    /    Risk assessment")
        canvas.drawRightString(doc.pagesize[0]-72,38,f"Page {doc.page}")
    SimpleDocTemplate(buf, title="RiskWise assessment").build(story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    def reply(self, obj, status=200, mime="application/json"):
        body = obj if isinstance(obj,bytes) else json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(body)))
        self.send_header("X-Content-Type-Options","nosniff")
        if mime == "application/pdf":
            self.send_header("Content-Disposition",'attachment; filename="RiskWise.pdf"')
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):
        return self.headers.get("Host") == f"127.0.0.1:{PORT}" and self.headers.get("Origin") in (
            None, f"http://127.0.0.1:{PORT}")

    def do_GET(self):
        if not self.allowed():
            return self.reply({},403)
        assets = {"/":("index.html","text/html"),"/app.js":("app.js","text/javascript"),
                  "/style.css":("style.css","text/css"),
                  "/overview.css":("overview.css","text/css"),
                  "/overview.js":("overview.js","text/javascript"),
                  "/register.js":("register.js","text/javascript"),
                  "/assessments.js":("assessments.js","text/javascript"),
                  "/assessments.css":("assessments.css","text/css"),
                  "/register.css":("register.css","text/css"),
                  "/inter.woff2":("inter.woff2","font/woff2")}
        if self.path in assets:
            name,mime = assets[self.path]
            return self.reply((ROOT/name).read_bytes(),mime=mime+("; charset=utf-8" if mime.startswith("text/") else ""))
        with closing(sqlite3.connect(DB)) as db:
            if self.path == "/data":
                items = [dict(id=i, **present(json.loads(b))) for i,b in db.execute("SELECT * FROM reports")]
                for item in items:
                    rows = db.execute("""SELECT recorded,value,active,critical,high FROM history
                        WHERE report_id=? ORDER BY id DESC LIMIT 12""", (item["id"],)).fetchall()
                    item["history"] = [dict(at=d, value=v, active=n,critical=c,high=h) for d,v,n,c,h in reversed(rows)]
                return self.reply(dict(items=items,ai=bool(os.getenv("GROQ_API_KEY"))))
            if self.path.startswith("/pdf/"):
                row = db.execute("SELECT body FROM reports WHERE id=?", (self.path[5:],)).fetchone()
                if row and json.loads(row[0])["risks"]:
                    return self.reply(report(present(json.loads(row[0]))),mime="application/pdf")
        self.reply({},404)

    def do_POST(self):
        if not self.allowed() or self.headers.get("Content-Type") != "application/json":
            return self.reply({},403)
        try:
            size = int(self.headers["Content-Length"] or 0)
            if not 0 < size <= 50000:
                raise ValueError
            x = json.loads(self.rfile.read(size))
            with closing(sqlite3.connect(DB)) as db, db:
                if self.path == "/new":
                    title,scenario = x["title"].strip(),x["scenario"].strip()
                    if type(x["ai"]) is not bool or not 1 <= len(title) <= 80 or not 1 <= len(scenario) <= 4000:
                        raise ValueError
                    context,tokens,risks = "",None,[]
                    if x["ai"] is True:
                        if not os.getenv("GROQ_API_KEY"):
                            return self.reply({"error":"Configure GROQ_API_KEY and restart."},400)
                        try:
                            context,risks,tokens = analyze(scenario)
                        except Exception:
                            return self.reply({"error":"Groq request or output validation failed. Check your model, quota and key, or use manual entry."},502)
                    data = dict(title=title,scenario=scenario,source="Groq" if risks else "Manual",
                                context=context,tokens=tokens,risks=[r.model_dump() for r in risks],
                                origins=["Groq"] * len(risks))
                    i = db.execute("INSERT INTO reports(body) VALUES (?)",(json.dumps(data),)).lastrowid
                elif self.path in ("/risk", "/review", "/bulk"):
                    i,j = x["id"],0 if self.path == "/bulk" else x["index"]
                    if type(i) is not int or type(j) is not int or i<1 or j < -1:
                        raise ValueError
                    db.execute("BEGIN IMMEDIATE")
                    data = json.loads(db.execute("SELECT body FROM reports WHERE id=?",(i,)).fetchone()[0])
                    version = data.get("revision", 0)
                    if x.get("revision", version) != version or (self.path in ("/review", "/bulk") and "revision" not in x):
                        return self.reply({"error": "Assessment changed. Reload before reviewing."},409)
                    if self.path == "/bulk":
                        reviews.bulk_update(data, x)
                    else:
                        reviews.update(data, x, j, self.path == "/review")
                    db.execute("UPDATE reports SET body=? WHERE id=?",(json.dumps(data),i))
                else:
                    return self.reply({},404)
                snapshot(db, i, data)
            self.reply({"id":i})
        except (ValueError,KeyError,TypeError,IndexError,AttributeError):
            self.reply({"error":"Check the required fields and rating limits."},400)


if __name__ == "__main__":
    init()
    print(f"Open http://127.0.0.1:{PORT}",flush=True)
    ThreadingHTTPServer(("127.0.0.1",PORT),Handler).serve_forever()
