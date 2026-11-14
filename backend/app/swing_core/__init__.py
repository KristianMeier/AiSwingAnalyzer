"""Python port of packages/swing-core (TypeScript).

The web app and the iPhone app measure the swing with the TypeScript code; the backend recalculates with this port.
tests/test_swing_core_golden.py requires it to produce exactly the numbers in packages/swing-core/fixtures/golden.json.
Keep the two in step: change the TypeScript first, run `npm run golden`, then make the Python tests pass.
"""
