"""Run Chrome checks against a disposable, offline-only RiskWise instance."""
import os
import subprocess
import tempfile
import threading
from pathlib import Path
from unittest.mock import Mock
import app


def run():
    os.chdir(app.ROOT)
    with tempfile.TemporaryDirectory() as folder:
        app.DB = Path(folder) / 'qa.db'
        app.init()
        os.environ['GROQ_API_KEY'] = 'offline-test'
        app.analyze = Mock(side_effect=[
            ValueError('Simulated provider failure'),
            ('Simulated context', [app.Risk(**r) for r in app.examples[1]['risks']], 125)
        ])
        with app.ThreadingHTTPServer(('127.0.0.1', 0), app.Handler) as server:
            app.PORT = server.server_port
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                subprocess.run(['node', 'check_ui.cjs', str(app.PORT)], check=True)
            finally:
                server.shutdown()


if __name__ == '__main__':
    run()
