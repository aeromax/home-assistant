"""Standalone test script for Infinite Campus API.

Run this BEFORE installing the HA integration to verify
the IC API works with your district.

Usage:
    python3 test_ic_api.py

Set environment variables before running:
    export IC_BASE_URL="https://YOUR_DISTRICT.infinitecampus.com"
    export IC_USERNAME="your_username"
    export IC_PASSWORD="your_password"
    export IC_DISTRICT="your_district_appName"
"""
import asyncio
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "ic_parent_api", "src"))

from ic_parent_api import InfiniteCampus


async def main():
    base_url = os.environ.get("IC_BASE_URL", "")
    username = os.environ.get("IC_USERNAME", "")
    password = os.environ.get("IC_PASSWORD", "")
    district = os.environ.get("IC_DISTRICT", "")

    if not all([base_url, username, password, district]):
        print("ERROR: Set IC_BASE_URL, IC_USERNAME, IC_PASSWORD, IC_DISTRICT env vars")
        print("Example:")
        print('  export IC_BASE_URL="https://mydistrict.infinitecampus.com"')
        print('  export IC_DISTRICT="mydistrict"')
        sys.exit(1)

    ic = InfiniteCampus(base_url, username, password, district, debug=True)

    try:
        print(f"Connecting to {base_url} as {username}...")
        students = await ic.students()

        if not students:
            print("WARNING: No students found. Auth may have succeeded but no data returned.")
            return

        for s in students:
            print(f"\nStudent: {s.firstname} {s.lastname} (ID: {s.personid})")

            assignments = await ic.assignments(s.personid)
            today = datetime.now().strftime("%Y-%m-%d")
            missing = [a for a in assignments if a.missing]
            upcoming = [a for a in assignments if a.duedate >= today and not a.missing]

            print(f"  Total assignments: {len(assignments)}")
            print(f"  Missing: {len(missing)}")

            print("\n  --- Missing Assignments ---")
            for a in missing:
                print(f"    [{a.coursename}] {a.assignmentname} (due {a.duedate})")

            print("\n  --- Recent Assignments (last 10) ---")
            sorted_assignments = sorted(assignments, key=lambda x: x.duedate, reverse=True)
            for a in sorted_assignments[:10]:
                status = []
                if a.missing:
                    status.append("MISSING")
                if a.late:
                    status.append("LATE")
                if a.turnedin:
                    status.append("turned in")
                if a.score is not None:
                    status.append(f"score: {a.score}")
                status_str = f" ({', '.join(status)})" if status else ""
                print(f"    [{a.coursename}] {a.assignmentname} due={a.duedate}{status_str}")

        print("\nSUCCESS: API connection works. You can proceed with the HA integration.")

    except Exception as e:
        print(f"\nERROR: {e}")
        print("\nIf you see 'Bad Credentials', check your username/password/district.")
        print("If you see a redirect or HTML response, your district may use SSO.")
        sys.exit(1)
    finally:
        await ic.close()


if __name__ == "__main__":
    asyncio.run(main())
