"""
FinTrack-AI Backend Test Suite Runner
Runs all unit and integration tests against the live FastAPI application.
"""
import sys
import time
import inspect
from fastapi.testclient import TestClient
from main import app
import tests.test_auth as test_auth
import tests.test_transactions as test_transactions

def run_suite():
    modules = [
        ("Authentication Suite", test_auth),
        ("Transactions & Categories Suite", test_transactions)
    ]

    total_passed = 0
    total_failed = 0
    start_time = time.time()

    print("=" * 60)
    print("  FINTRACK-AI BACKEND VERIFICATION TEST RUNNER")
    print("=" * 60)

    with TestClient(app) as client:
        for suite_name, module in modules:
            print(f"\n---> Running: {suite_name}")
            test_funcs = [
                (name, func) for name, func in inspect.getmembers(module, inspect.isfunction)
                if name.startswith("test_")
            ]

            for name, func in test_funcs:
                test_start = time.time()
                try:
                    func(client)
                    duration = (time.time() - test_start) * 1000
                    print(f"  [PASS] {name} ({duration:.1f}ms)")
                    total_passed += 1
                except Exception as e:
                    duration = (time.time() - test_start) * 1000
                    print(f"  [FAIL] {name} ({duration:.1f}ms)")
                    print(f"         Error: {str(e)}")
                    total_failed += 1

    total_time = time.time() - start_time
    print("\n" + "=" * 60)
    print(f"Test Summary: {total_passed} passed, {total_failed} failed, took {total_time:.2f}s")
    print("=" * 60)

    if total_failed > 0:
        sys.exit(1)
    else:
        print("\nAll backend test cases passed successfully!\n")
        sys.exit(0)

if __name__ == "__main__":
    run_suite()
