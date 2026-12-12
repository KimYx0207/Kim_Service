"""Exercise the shipped commands from an unrelated directory, without market data."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = '<nav><a href="#daily">日报</a></nav><section id="daily"><div>观察值 123</div></section>'


class WorkflowTest(unittest.TestCase):
    def run_command(self, script, *args, expected=0):
        with tempfile.TemporaryDirectory() as folder:
            process = subprocess.run(
                [sys.executable, "-B", "-X", "utf8", ROOT / "scripts" / script, *args],
                cwd=folder, capture_output=True, encoding="utf-8", timeout=15,
            )
        self.assertEqual(process.returncode, expected, process.stdout + process.stderr)
        return process.stdout

    def test_original_sizing_example(self):
        output = self.run_command("position_sizing.py", "--self-test")
        self.assertIn("判定：PASS", output)

    def test_dashboard_accepts_original_and_rejects_damaged_copies(self):
        with tempfile.TemporaryDirectory() as folder:
            report = Path(folder) / "合成 样例.html"
            report.write_text(SAMPLE, encoding="utf-8")
            output = self.run_command("check_dashboard.py", report, "--expect", "123", "--self-test")
            self.assertIn("判定：PASS", output)
            self.assertEqual(report.read_text(encoding="utf-8"), SAMPLE)
            for html in (SAMPLE.replace("#daily", "#missing"), SAMPLE.replace("123", "456"),
                         SAMPLE + '<img src="https://example.invalid/test.svg">',
                         SAMPLE + '<script>location.reload()</script>', ""):
                with self.subTest(html=html):
                    report.write_text(html, encoding="utf-8")
                    self.run_command("check_dashboard.py", report, "--expect", "123", expected=1)


if __name__ == "__main__":
    unittest.main()
