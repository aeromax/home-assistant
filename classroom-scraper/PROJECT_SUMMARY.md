# Infinite Campus Assignments Dashboard for Home Assistant

## Problem

A fragile Playwright-based browser automation running on a separate server scrapes Google Classroom to show a child's assignments on a Home Assistant dashboard. It breaks frequently. The child's school also uses Infinite Campus (IC), which has an internal API that can be accessed with parent portal credentials — no browser automation needed.

## Solution

Instead of scraping Google Classroom, we use the Infinite Campus parent portal API to pull assignment data directly into Home Assistant as sensors, then display missing and upcoming assignments on a dashboard card.

This project is built on two existing open-source repos that had critical bugs preventing them from working. We forked and fixed both.

## Architecture

```
Infinite Campus API
        ↓ (HTTP/JSON, authenticates via /campus/verify.jsp)
ic_parent_api (forked Python library)
        ↓
custom_components/infinitecampus (forked HA integration)
        ↓ (DataUpdateCoordinator, polls every 4 hours)
sensor.infinite_campus_assignments (raw assignment data)
        ↓
template sensors (Jinja2 filtering)
  ├── sensor.missing_assignments
  └── sensor.upcoming_assignments
        ↓
tailwindcss-template-card + DaisyUI (dashboard card)
```

## Project Structure

```
classroom-scraper/
├── ic_parent_api/                    # Forked from schwartzpub/ic_parent_api
│   └── src/ic_parent_api/
│       ├── ic_api_client.py          # HTTP client (auth, API calls)
│       ├── infinitecampus.py         # High-level async API
│       ├── models/
│       │   ├── base.py               # Pydantic response models
│       │   ├── assignment.py         # Assignment DataModel wrapper
│       │   ├── student.py            # Student DataModel wrapper
│       │   └── ...                   # course, term, enrollment, etc.
│       └── base.py                   # DataModel base class (as_dict)
│
├── custom_components/infinitecampus/ # Forked from schwartzpub/infinite_campus_hassio
│   ├── __init__.py                   # HA integration setup/teardown
│   ├── infinitehub.py                # DataUpdateCoordinator hub
│   ├── sensor.py                     # HA sensor entities
│   ├── config_flow.py                # UI config flow (base_url, district, user, pass)
│   ├── const.py                      # Constants (scan interval, config keys)
│   └── manifest.json                 # HA integration manifest
│
├── templates.yaml                    # Template sensors for missing/upcoming filtering
├── dashboard.yaml                    # Lovelace card YAML (tailwindcss-template-card + DaisyUI)
└── test_ic_api.py                    # Standalone API test script (run FIRST)
```

## Bugs Fixed in ic_parent_api (original: schwartzpub/ic_parent_api)

1. **Pydantic v2 incompatibility** — Original pinned `pydantic>=1.8.2,<1.10.16` and used `class Config`. HA ships pydantic v2. Migrated all models to `ConfigDict(populate_by_name=True)`. Updated dependency to `pydantic>=2.0`.
2. **`StudentResponse.middleName` not optional** — Crashes if student has no middle name. Changed to `Optional[str] = None`. Also fixed the `Student.middlename` property return type.
3. **Hardcoded `structureID=1210` in `get_terms()`** — Only worked for one district. Made it an optional parameter.
4. **New aiohttp session per request** — Created and authenticated a new session for every API call. Refactored to reuse a single session with lazy initialization via `_ensure_session()`.
5. **Session leak on auth failure** — If authentication failed, the created session was never closed. Added try/except cleanup.
6. **Version mismatch** — `pyproject.toml` said `0.0.14`, manifest expected `0.0.16`. Aligned to `0.0.15`.

## Bugs Fixed in infinite_campus_hassio (original: schwartzpub/infinite_campus_hassio)

1. **Hub constructor crash** — `InfiniteHub.__init__` accessed `self.config_entry.data` before `DataUpdateCoordinator.__init__` sets `config_entry`. This was the likely cause of GitHub issue #5 ("No entries in HA"). Fixed by passing `ConfigEntry` explicitly to the constructor.
2. **No `_async_update_data` method** — Each sensor independently called `poll_*` methods, which each fetched students separately (3x redundant API calls per cycle). Implemented proper `_async_update_data` that fetches everything once.
3. **Sensors not using CoordinatorEntity** — Sensors used `async_update` + `poll_*` instead of reading from coordinator data. Rewrote sensors to extend `CoordinatorEntity` and read from `coordinator.data`.
4. **1-minute scan interval** — Way too aggressive for a school portal. Changed to 4 hours.
5. **Removed unused `setup()` function** and dead `SCAN_INTERVAL` assignment in sensor.py.
6. **Proper cleanup** — `async_unload_entry` now calls `hub.client.close()` to clean up the aiohttp session.

## What the Dashboard Card Shows

- **Missing section** (top, red) — Assignments flagged as missing, sorted by due date. Shows assignment name, course name, due date, and score percentage if available.
- **Upcoming section** (bottom, blue) — Future assignments not yet missing, sorted by due date ascending. Shows relative date labels (TODAY/TMW/day name), assignment name, course name, and "Turned In" badge if applicable.
- Uses `tailwindcss-template-card` + DaisyUI to match the existing mealplan card style (see `/Users/x156270/dev/home-assistant/mealplan/dashboard.yaml` for reference).

## What Needs to Happen Next

### Step 1: Test the API (go/no-go gate)

```bash
cd /path/to/classroom-scraper
pip install aiohttp pydantic
export IC_BASE_URL="https://YOUR_DISTRICT.infinitecampus.com"
export IC_USERNAME="your_username"
export IC_PASSWORD="your_password"
export IC_DISTRICT="your_district_appName"
python3 test_ic_api.py
```

The `IC_DISTRICT` value is the `appName` hidden input on the IC login page — inspect the page source after searching for your district to find it.

**If this fails** (SSO redirect, auth errors, no data), the fallback plan is Browser Use + Gemini Flash (LLM-driven browser agent, ~$0.15–$0.30/month at 1x/day). That hasn't been built yet.

### Step 2: Install in Home Assistant

1. Install the forked `ic_parent_api` into HA's Python environment:
   ```
   pip install /path/to/classroom-scraper/ic_parent_api/
   ```
   Or copy the `src/ic_parent_api` package into HA's site-packages.

2. Copy `custom_components/infinitecampus/` to `<ha_config>/custom_components/infinitecampus/`

3. Add to `configuration.yaml` (if not already present):
   ```yaml
   template: !include templates.yaml
   ```

4. Copy `templates.yaml` to `<ha_config>/templates.yaml` (or merge into existing)

5. Restart Home Assistant (full restart, not quick reload)

6. Add the integration: Settings → Devices & Services → Add Integration → "Infinite Campus"
   - Enter: base URL, district appName, username, password

### Step 3: Verify Sensors

In Developer Tools → States, check:
- `sensor.infinite_campus_assignments` — state should be a count, `assignments` attribute should be a list of dicts
- `sensor.missing_assignments` — filtered subset
- `sensor.upcoming_assignments` — filtered subset

### Step 4: Add Dashboard Card

Copy the contents of `dashboard.yaml` into a manual Lovelace card (Edit Dashboard → Add Card → Manual). Requires `tailwindcss-template-card` custom card to be installed (same as the mealplan dashboard).

## Fallback Plan (not yet implemented)

If the IC API doesn't work with this district, the plan is to use [Browser Use](https://github.com/browser-use/browser-use) (open-source LLM-driven browser automation) with Gemini 2.5 Flash as the LLM. This would:
- Run in a Docker sidecar container alongside HA
- Navigate the IC parent portal with a real browser, guided by the LLM
- Extract assignment data and write to `/config/www/ic_assignments.json`
- Be read by a `command_line` sensor (same pattern as the mealplan sensor)
- Cost ~$0.005–$0.01 per run (~$0.15–$0.30/month at 1x/day)

## Reference: Existing HA Patterns

The user's HA setup uses these patterns (see `/Users/x156270/dev/home-assistant/mealplan/` for examples):
- `command_line` sensors reading JSON files from `/config/www/`
- `pyscript` with `allow_all_imports: true` and `allow_all_builtins: true`
- `tailwindcss-template-card` + DaisyUI dark theme for Lovelace cards
- `shell_command` for writing files via Python one-liners
- Webhook-triggered automations for data updates
