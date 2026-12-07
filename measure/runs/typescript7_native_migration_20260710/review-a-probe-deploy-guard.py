"""Review A probe: exercise the Phase 8 deploy-word guard helper.

The probe prints the guard hits for a set of deploy and cloud commands. It
reads the committed Phase 8 module and calls its own helper. It writes no
file and runs no product command.

Usage: python3 review-a-probe-deploy-guard.py
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from measure.tests import (  # noqa: E402
    test_typescript7_native_migration_phase8_revalidation as m,
)

COMMANDS = [
    "gcloud builds submit --config x.yaml",
    "gcloud run deploy --image=x",
    "gcloud app deploy apps/storytime",
    "gcloud sql instances list",
    "docker push gcr.io/x/y:z",
    "git push origin main",
    "vinext deploy --prod",
    "wrangler deploy",
    "gcloud workflows deploy --location=us",
    "gcloud composer environments create e1",
    "gcloud source deploy app",
    "gcloud deploy",
    "gcloud scheduler jobs deploy j",
    "gcloud tasks deploy t",
    "gcloud logging read gce",
    "gcloud service-account list",
    "gcloud regions list",
    "gcloud dataproc clusters create c1",
    "gcloud deploy app",
    "gcloud beta builds submit",
    ".gcloudignore",
    "review.gcloudignore",
]


def main() -> int:
    """Print the guard hits for every command.

    Returns:
        0 when the probe ran.
    """
    for command in COMMANDS:
        print(repr(command), "->", m._deploy_command_hits(command))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
