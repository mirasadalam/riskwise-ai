"""Save a key locally with explicit consent, then test without logging secrets."""
from pathlib import Path
import os
import tkinter as tk
from tkinter import messagebox, simpledialog
from dotenv import set_key, load_dotenv

root = Path(__file__).resolve().parent
env = root / ".env"


def record(status):
    (root / "connection.log").write_text(status, encoding="utf8")


def connect():
    window = tk.Tk()
    window.withdraw()
    record("Waiting for input")
    try:
        key = simpledialog.askstring("RiskWise AI - Connect Groq",
            "Paste the replacement key here. Do not use the revoked key.\n"
            "OK saves it in the local, Git-ignored .env file before testing.\n"
            "The key stays saved even if the two Groq calls fail.\n"
            "Only a fictional retailer scenario is used for this test.",
            parent=window, show="*")
        if key is None:
            record("Cancelled")
            return
        key = key.strip()
        if not key.startswith("gsk_") or any(c.isspace() for c in key):
            record("Invalid key format")
            messagebox.showerror("RiskWise AI", "Paste the entire Groq key without quotes.")
            return
        set_key(str(env), "GROQ_API_KEY", key)
        os.environ["GROQ_API_KEY"] = key
        load_dotenv(env)
        record("Saved. Testing Groq.")
        from engine import analyze
        context, risks, tokens = analyze("A fictional retailer plans a weekend inventory migration for three stores with two engineers and no rehearsal.")
        if not context.strip() or not 5 <= len(risks) <= 8:
            raise ValueError("Unexpected response")
        result = f"Live test passed. {len(risks)} risks, {tokens or 'unreported'} tokens."
        record(result)
        messagebox.showinfo("RiskWise AI", result)
    except Exception as exc:
        code = getattr(exc, "status_code", None)
        status = type(exc).__name__ + (f" HTTP {code}" if isinstance(code,int) else "")
        record(status)
        messagebox.showerror("RiskWise AI", "Connection test failed. " + status)
    finally:
        window.destroy()


if __name__ == "__main__":
    connect()
