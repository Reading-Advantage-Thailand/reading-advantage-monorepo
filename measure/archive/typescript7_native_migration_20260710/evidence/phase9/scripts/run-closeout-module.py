"""Runs the Phase 9 module with docstrings suppressed so each result is one line."""
import sys
sys.path.insert(0, "/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
import unittest
from measure.tests import test_typescript7_native_migration_phase9_ci as m

CLASSES = [m.P9CommonTests, m.P9ScopeTests, m.P9RootTests, m.P9AppTests, m.P9DocsTests, m.P9AggregateTests, m.P9PhaseTests]
suite = unittest.TestSuite()
loader = unittest.TestLoader()
for case in CLASSES:
    for name in loader.getTestCaseNames(case):
        test = case(name)
        test._testMethodDoc = None
        suite.addTest(test)
result = unittest.TextTestRunner(verbosity=2).run(suite)
sys.exit(0 if result.wasSuccessful() else 1)
