"""Interactive, local-only credential entry and two-stage Groq smoke test."""
import os
import tkinter as tk
from tkinter import simpledialog, messagebox
from pathlib import Path
from dotenv import dotenv_values, set_key
from engine import analyze, score

ENV = Path(__file__).resolve().with_name(".env")


def main():
    saved = dotenv_values(ENV)
    key = os.getenv("GROQ_API_KEY") or saved.get("GROQ_API_KEY")
    if not key:
        print("Create a key at https://console.groq.com/keys")
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        try:
            key = (simpledialog.askstring("RiskWise AI - Groq setup",
                "Paste a NEW Groq API key in the box below.\n"
                "OK runs two live calls using fictional data.\n"
                "The key is saved locally only after the test passes.",
                show="*", parent=root) or "").strip()
        finally:
            root.destroy()
    if not key or not key.startswith("gsk_") or not key.isascii() or not key[4:].replace("_","").replace("-","").isalnum():
        print("No valid Groq key entered. Nothing saved.")
        return 1
    os.environ["GROQ_API_KEY"] = key
    if saved.get("GROQ_MODEL"):
        os.environ.setdefault("GROQ_MODEL", saved["GROQ_MODEL"])
    print("Testing two Groq calls with a fictional retailer. No personal data is included.")
    try:
        context, risks, tokens = analyze(
            "A fictional retailer is migrating stock records from three shops to a "
            "single cloud service over a weekend with two engineers and no rehearsal."
        )
        if not context.strip() or not 5 <= len(risks) <= 8 or not all(
            1 <= score(r)[0] <= 25 for r in risks
        ):
            print("Response did not meet the risk register requirements. Nothing saved.")
            return 1
    except Exception as exc:
        print("Test failed:", type(exc).__name__, "HTTP", getattr(exc, "status_code", "unavailable"))
        print("Check the key, model availability, network and quota. No changes saved.")
        return 1
    set_key(str(ENV), "GROQ_API_KEY", key)
    print("Live test passed.", len(risks), "validated risks. Tokens:", tokens or "unreported")
    print("Key saved in local .env. Keep this file private. Open http://127.0.0.1:8765")
    return 0


if __name__ == "__main__":
    result = main()
    if not result:
        messagebox.showinfo("RiskWise AI", "Live Groq test passed. Your key is saved locally.")
    raise SystemExit(result)
