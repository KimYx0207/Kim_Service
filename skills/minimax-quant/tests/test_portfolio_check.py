"""Portable, synthetic checks for the MiniMax portfolio review CLI."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import portfolio_check as review  # noqa: E402


def sample():
    return {
        "capital": 10_000,
        "risk_per_trade": 1000,
        "limits": {"single": 0.2, "industry": 0.2, "total": 0.9},
        "positions": [{"code": code, "price": 10, "stop": 9, "industry": "甲"} for code in ("A", "B")],
    }


class PortfolioCheckTests(unittest.TestCase):
    def test_original_self_test_preserves_single_position_lots(self):
        cfg = review.sizing.SELF_TEST_CFG
        result = review.check(cfg)
        self.assertTrue(result["simulation_only"])
        self.assertTrue(result["within_limits"])
        self.assertEqual(list(result["individual_lots"].values()), [0, 1, 3])

    def test_shared_budgets_do_not_change_individual_results(self):
        cfg = sample()
        cfg["limits"]["total"] = 0.3
        result = review.check(cfg)
        self.assertFalse(result["within_limits"])
        self.assertEqual(result["individual_lots"], {"A": 2, "B": 2})
        self.assertEqual({v["limit"] for v in result["violations"]}, {"industry", "total"})
        self.assertEqual(result["market_value"], 4000)

    def test_existing_shares_count_against_every_limit(self):
        cfg = sample()
        cfg["positions"] = [dict(cfg["positions"][0], shares=100)]
        cfg["limits"].update(industry=1, total=0.2)
        result = review.check(cfg)
        self.assertEqual(result["market_value"], 3000)
        self.assertEqual({v["limit"] for v in result["violations"]}, {"single", "total"})

    def test_principal_includes_purchase_fees(self):
        cfg = sample()
        cfg.update(capital=1000, limits={})
        cfg["positions"].pop()
        result = review.check(cfg)
        self.assertEqual(result["cash_required"], 1005.01)
        self.assertEqual([v["limit"] for v in result["violations"]], ["capital"])
        cfg["fees"] = {"commission_rate": 0, "commission_min": 0, "transfer_fee": 0}
        self.assertTrue(review.check(cfg)["within_limits"])

    def test_no_order_no_minimum_fee_and_custom_lot_size(self):
        cfg = sample()
        cfg.update(lot_size=50, risk_per_trade=1)
        result = review.check(cfg)
        self.assertTrue(result["within_limits"])
        self.assertEqual(result["cash_required"], 0)
        cfg.update(risk_per_trade=1000)
        cfg["positions"][1]["industry"] = "乙"
        self.assertEqual(review.check(cfg)["individual_lots"], {"A": 4, "B": 4})

    @patch("portfolio_check.sizing.analyze", side_effect=AssertionError("unvalidated sizing"))
    def test_unsafe_inputs_rejected_before_sizing(self, _):
        for change in [
            {"lot_size": 0},
            {"lot_size": 1.5},
            {"capital": float("nan")},
            {"capital": 10**18},
            {"capital": 600_000_000},
            {"capital": 0},
            {"risk_per_trade": -1},
            {"fees": {"commission_rate": -1}},
            {"fees": {"stamp_tax_sell": float("inf")}},
            {"fees": {"typo": 0.1}},
            {"limits": {"total": 1.1}},
            {"limits": {"single": True}},
            {"positions": []},
            {"positions": [None]},
        ]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                review.check(sample() | change)
        for change in [
            {"price": 0},
            {"price": float("inf")},
            {"stop": 10},
            {"stop": 0},
            {"code": " A "},
            {"code": ""},
            {"shares": -1},
            {"shares": 1.5},
        ]:
            cfg = sample()
            cfg["positions"][1].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                review.check(cfg)

    def test_cli_exit_status_and_read_only_input(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "input.json"
            valid = sample()
            valid["positions"].pop()
            for payload, expected in ((sample(), 1), (valid, 0), ({}, 2)):
                original = json.dumps(payload).encode()
                path.write_bytes(original)
                proc = subprocess.run(
                    [sys.executable, "-B", str(SCRIPTS / "portfolio_check.py"), "--input", str(path)],
                    capture_output=True,
                    timeout=15,
                    cwd=folder,
                    check=False,
                )
                self.assertEqual(proc.returncode, expected, proc.stderr)
                if expected == 2:
                    self.assertIn("error", json.loads(proc.stderr))
                else:
                    self.assertEqual(json.loads(proc.stdout)["within_limits"], not expected)
                self.assertEqual(path.read_bytes(), original)
                self.assertEqual(list(path.parent.iterdir()), [path])


if __name__ == "__main__":
    unittest.main()
