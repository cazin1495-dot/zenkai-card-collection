from pathlib import Path
import subprocess
import tempfile
import json
import re
import math

vitest = "./node_modules/.bin/vitest"
target = "src/components/BoosterPreviewDialog.test.tsx"

folder = Path(tempfile.mkdtemp(
    prefix="zenkai-tests-apercu-"
))

listing = subprocess.check_output(
    [vitest, "list", target, "--no-color"],
    text=True
)

names = [
    line.strip().rsplit(" > ", 1)[-1]
    for line in listing.splitlines()
    if " > " in line
]

assert names, "Aucun test detecte"
assert len(set(names)) == len(names), "Noms de tests ambigus"

batch_size = 8
total = len(names)
groups = math.ceil(total / batch_size)
passed = 0

print("Tests detectes :", total, flush=True)
print("Rapports :", folder, flush=True)

for start in range(0, total, batch_size):
    group = names[start:start + batch_size]
    number = start // batch_size + 1

    pattern = "(?:" + "|".join(
        re.escape(name) for name in group
    ) + ")$"

    report = folder / f"groupe-{number:02d}.json"

    print(
        f"\n===== GROUPE {number}/{groups} =====",
        flush=True
    )

    result = subprocess.run([
        "timeout", "180s",
        vitest, "run", target,
        "--maxWorkers=1",
        "--no-file-parallelism",
        "--testNamePattern", pattern,
        "--reporter=json",
        "--outputFile", str(report),
        "--no-color"
    ])

    if report.exists():
        data = json.loads(report.read_text())

        for suite in data.get("testResults", []):
            for test in suite.get("assertionResults", []):
                if test.get("status") == "failed":
                    print("ECHEC :", test.get("fullName"))
                    for message in test.get("failureMessages", []):
                        print(message[:3000])

    if result.returncode != 0:
        raise SystemExit(result.returncode)

    assert report.exists(), "Rapport manquant"
    assert data["success"] is True
    assert data["numFailedTests"] == 0
    assert data["numPassedTests"] == len(group)

    passed += data["numPassedTests"]

    print(f"OK - {passed}/{total}", flush=True)

assert passed == total

print(f"\n===== {passed}/{total} TESTS VALIDES =====")
