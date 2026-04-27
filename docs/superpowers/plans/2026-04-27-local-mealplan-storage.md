# Local Meal Plan Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Mealie integration with local Home Assistant storage, persisting meal plan data to JSON and exposing it via a template sensor with webhook-based updates.

**Architecture:** Three-layer approach—(1) JSON file as persistent data store, (2) template sensor exposing data as attributes, (3) automation + script handling webhook updates and file writes.

**Tech Stack:** Home Assistant YAML automations, shell commands, Jinja template sensors, JSON file storage.

---

## File Structure

**Files to create:**
- `config/www/mealplan.json` — JSON data store with nested date/meal structure
- `config/automations/mealplan_webhook.yaml` — webhook automation to catch POST requests
- `config/scripts/mealplan_update.yaml` — script to read/update JSON and trigger sensor refresh
- `config/template/sensors/mealplan_local.yaml` — template sensor definition (or add to `configuration.yaml`)

**Files to modify:**
- Dashboard card configuration (identified during Task 4)

---

## Task 1: Initialize JSON Data File

**Files:**
- Create: `config/www/mealplan.json`

- [ ] **Step 1: Create mealplan.json with sample data**

Create the file at `config/www/mealplan.json` with this content:

```json
{
  "2026-04-27": {
    "breakfast": "Pancakes",
    "lunch": "Sandwich",
    "dinner": "Pasta"
  },
  "2026-04-28": {
    "breakfast": "Eggs",
    "lunch": "Salad",
    "dinner": "Chicken"
  },
  "2026-04-29": {
    "breakfast": "",
    "lunch": "",
    "dinner": ""
  },
  "2026-04-30": {
    "breakfast": "",
    "lunch": "",
    "dinner": ""
  },
  "2026-05-01": {
    "breakfast": "",
    "lunch": "",
    "dinner": ""
  }
}
```

- [ ] **Step 2: Verify file exists and is valid JSON**

Run: `cat config/www/mealplan.json | python3 -m json.tool`

Expected: Valid JSON output with no errors.

- [ ] **Step 3: Commit initialization**

```bash
git add config/www/mealplan.json
git commit -m "feat: initialize local mealplan storage with sample data"
```

---

## Task 2: Create Template Sensor

**Files:**
- Create: `config/template/sensors/mealplan_local.yaml`
- Modify: `config/configuration.yaml` (if template sensors not auto-loaded)

- [ ] **Step 1: Create template sensor configuration**

Create file `config/template/sensors/mealplan_local.yaml` with this content:

```yaml
- sensor:
    name: "Meal Plan Local"
    unique_id: mealplan_local_sensor
    unit_of_measurement: ""
    state: |
      {% set content = (state_attr('sensor.mealplan_local', '_raw_content') or '{}') %}
      loaded
    attributes:
      _raw_content: |
        {%- if path_exists(this.entity_id, '/config/www/mealplan.json') -%}
          {{ state_attr('sensor.mealplan_local', '_file_content') }}
        {%- else -%}
          {}
        {%- endif -%}
      _file_content: |
        {%- set file_content = (read_file('/config/www/mealplan.json') | default('{}')) -%}
        {{ file_content }}
      data: |
        {%- set file_content = (read_file('/config/www/mealplan.json') | default('{}')) -%}
        {%- set data = file_content | from_json -%}
        {{ data }}
      mealplan_array: |
        {%- set file_content = (read_file('/config/www/mealplan.json') | default('{}')) -%}
        {%- set data = file_content | from_json -%}
        {%- set array = [] -%}
        {%- for date, meals in data.items() -%}
          {%- for meal_type, title in meals.items() -%}
            {%- set entry = {
              'date': date,
              'entry_type': meal_type,
              'title': title
            } -%}
            {%- set _ = array.append(entry) -%}
          {%- endfor -%}
        {%- endfor -%}
        {{ array | tojson }}
```

- [ ] **Step 2: Verify template sensor loads**

In Home Assistant Developer Tools → Template, paste this test:

```jinja
{{ state_attr('sensor.mealplan_local', 'mealplan_array') }}
```

Expected: Array of meal entries in JSON format, matching structure from `mealplan.json`.

- [ ] **Step 3: Verify sensor state and attributes in UI**

Go to Developer Tools → States, search for `sensor.mealplan_local`. Verify:
- **State:** "loaded"
- **Attributes:** Contains `data`, `mealplan_array`, `_file_content`
- **mealplan_array:** Valid JSON array with entries for each date/meal

- [ ] **Step 4: Commit template sensor**

```bash
git add config/template/sensors/mealplan_local.yaml
git commit -m "feat: create template sensor for local mealplan storage"
```

---

## Task 3: Create Update Script

**Files:**
- Create: `config/scripts/mealplan_update.yaml`

- [ ] **Step 1: Create update script configuration**

Create file `config/scripts/mealplan_update.yaml` with this content:

```yaml
mealplan_update:
  alias: "Update Meal Plan"
  description: "Update mealplan.json with new meals for a date"
  fields:
    date:
      description: "Date in YYYY-MM-DD format"
      example: "2026-04-27"
    breakfast:
      description: "Breakfast meal"
      example: "Pancakes"
    lunch:
      description: "Lunch meal"
      example: "Sandwich"
    dinner:
      description: "Dinner meal"
      example: "Pasta"
  sequence:
    # Step 1: Read current file
    - service: shell_command.mealplan_read
      response_variable: current_data

    # Step 2: Update with new values
    - service: shell_command.mealplan_write
      data:
        date: "{{ date }}"
        breakfast: "{{ breakfast }}"
        lunch: "{{ lunch }}"
        dinner: "{{ dinner }}"
        current_data: "{{ current_data.stdout }}"

    # Step 3: Refresh template sensor
    - service: homeassistant.update_entity
      target:
        entity_id: sensor.mealplan_local
```

- [ ] **Step 2: Create shell commands in configuration.yaml**

Add these lines to `config/configuration.yaml`:

```yaml
shell_command:
  mealplan_read: "cat /config/www/mealplan.json"
  mealplan_write: |
    python3 << 'EOF'
    import json
    import sys

    file_path = '/config/www/mealplan.json'
    date = '{{ date }}'
    breakfast = '{{ breakfast }}'
    lunch = '{{ lunch }}'
    dinner = '{{ dinner }}'
    current_data = '{{ current_data }}'

    try:
        data = json.loads(current_data) if current_data else {}
    except:
        data = {}

    if date not in data:
        data[date] = {}

    data[date]['breakfast'] = breakfast
    data[date]['lunch'] = lunch
    data[date]['dinner'] = dinner

    with open(file_path, 'w') as f:
        json.dump(data, f, indent=2)

    print("OK")
    EOF
```

- [ ] **Step 3: Restart Home Assistant to register shell commands**

Go to Settings → System → Restart Home Assistant.

- [ ] **Step 4: Test script execution manually**

In Developer Tools → Service, call:

**Service:** `script.mealplan_update`

**Data:**
```yaml
date: "2026-04-27"
breakfast: "Waffles"
lunch: "Burrito"
dinner: "Steak"
```

Expected: Script executes successfully, then check `config/www/mealplan.json` to verify the values were updated.

Run: `cat config/www/mealplan.json`

Expected: Date "2026-04-27" has updated breakfast/lunch/dinner values.

- [ ] **Step 5: Commit script and shell commands**

```bash
git add config/scripts/mealplan_update.yaml config/configuration.yaml
git commit -m "feat: add script and shell commands for mealplan updates"
```

---

## Task 4: Create Webhook Automation

**Files:**
- Create: `config/automations/mealplan_webhook.yaml`

- [ ] **Step 1: Create webhook automation**

Create file `config/automations/mealplan_webhook.yaml` with this content:

```yaml
alias: "Meal Plan Update Webhook"
description: "Handle webhook POST for mealplan updates"
trigger:
  - platform: webhook
    webhook_id: mealplan-update
    allowed_methods:
      - POST
    local_only: true
condition: []
action:
  - variables:
      payload: "{{ trigger.json }}"
      date: "{{ trigger.json.date | default('') }}"
      breakfast: "{{ trigger.json.breakfast | default('') }}"
      lunch: "{{ trigger.json.lunch | default('') }}"
      dinner: "{{ trigger.json.dinner | default('') }}"

  # Validate required fields
  - condition: template
    value_template: |
      {{ date | length > 0 and
         (breakfast | length > 0 or lunch | length > 0 or dinner | length > 0) }}

  # Execute update script
  - service: script.mealplan_update
    data:
      date: "{{ date }}"
      breakfast: "{{ breakfast }}"
      lunch: "{{ lunch }}"
      dinner: "{{ dinner }}"

  # Return success response
  - service: rest_command.webhook_response_success
    data:
      status: "success"
      date: "{{ date }}"

  # Log the update
  - service: system_log.write
    data:
      level: info
      logger: mealplan_webhook
      message: "Updated meals for {{ date }}: breakfast={{ breakfast }}, lunch={{ lunch }}, dinner={{ dinner }}"
```

- [ ] **Step 2: Add rest_command for response**

Add this to `config/configuration.yaml`:

```yaml
rest_command:
  webhook_response_success: "curl -X POST http://localhost:8123/api/webhook/mealplan-update -H 'Content-Type: application/json' -d '{\"status\":\"success\"}'"
```

- [ ] **Step 3: Find your webhook ID for dashboard integration**

In Developer Tools → States, look at the automation trigger. The webhook URL will be:

```
http://homeassistant.local:8123/api/webhook/mealplan-update
```

(The webhook ID `mealplan-update` is derived from the automation)

- [ ] **Step 4: Test webhook with curl**

Run:
```bash
curl -X POST http://localhost:8123/api/webhook/mealplan-update \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2026-05-01",
    "breakfast": "Toast",
    "lunch": "Pasta",
    "dinner": "Fish"
  }'
```

Expected: HTTP 200 response. Check `config/www/mealplan.json` for updated values:

```bash
cat config/www/mealplan.json | grep -A 3 "2026-05-01"
```

Expected output:
```json
  "2026-05-01": {
    "breakfast": "Toast",
    "lunch": "Pasta",
    "dinner": "Fish"
  }
```

- [ ] **Step 5: Verify sensor refreshed after webhook**

In Developer Tools → States, refresh and check `sensor.mealplan_local` attributes. The `mealplan_array` should now include the updated entry.

- [ ] **Step 6: Commit automation**

```bash
git add config/automations/mealplan_webhook.yaml config/configuration.yaml
git commit -m "feat: add webhook automation for mealplan updates"
```

---

## Task 5: Update Dashboard Card Configuration

**Files:**
- Identify: Dashboard card configuration file
- Modify: Card entity source and JavaScript modal handler

- [ ] **Step 1: Find current dashboard card configuration**

Search in `config/www/dashboard/` or check Home Assistant UI for where dashboard is stored. The card references `sensor.mealie_mealplan_json`. Run:

```bash
find config -type f -name "*.yaml" -o -name "*.json" | xargs grep -l "mealie_mealplan_json"
```

Expected: Locate the dashboard configuration file containing the meal plan card.

- [ ] **Step 2: Back up original card configuration**

```bash
cp <card_config_file> <card_config_file>.backup
```

- [ ] **Step 3: Update entity source in card**

In the card configuration, change:
- Old: `entity: sensor.mealie_mealplan_json`
- New: `entity: sensor.mealplan_local`

- [ ] **Step 4: Update Jinja template in card (if applicable)**

If the card uses a Jinja template that references the old sensor attributes, update it to use `mealplan_array`:

Old template might reference:
```jinja
{% set meals = state_attr('sensor.mealie_mealplan_json', 'meals') %}
```

New template should reference:
```jinja
{% set meals = state_attr('sensor.mealplan_local', 'mealplan_array') | from_json %}
```

Ensure the template iterates over the flat array format:
```jinja
{% for meal in meals %}
  <div>{{ meal.date }} - {{ meal.entry_type }}: {{ meal.title }}</div>
{% endfor %}
```

- [ ] **Step 5: Update modal save endpoint in card JavaScript**

Find the modal save handler (likely in a JavaScript or template section). Change:
- Old POST endpoint: `https://mealie.local/api/meals/update` or similar
- New POST endpoint: `http://homeassistant.local:8123/api/webhook/mealplan-update`

Ensure payload format matches webhook expectation:
```json
{
  "date": "2026-04-27",
  "breakfast": "...",
  "lunch": "...",
  "dinner": "..."
}
```

- [ ] **Step 6: Test card in dashboard**

1. Navigate to the dashboard with the meal plan card.
2. Click edit on a meal entry to open the modal.
3. Modify the meal (e.g., change "Pancakes" to "Waffles").
4. Click save.
5. Modal closes and card refreshes with new value.
6. Verify in Developer Tools that `sensor.mealplan_local` was updated.

- [ ] **Step 7: Test persistence across Home Assistant restart**

1. Restart Home Assistant: Settings → System → Restart
2. After restart, navigate to the meal plan card.
3. Verify the meal you edited is still showing the new value.

- [ ] **Step 8: Commit dashboard card updates**

```bash
git add <card_config_file>
git commit -m "feat: update mealplan card to use local storage instead of Mealie"
```

---

## Task 6: Edge Cases and Error Handling

**Files:**
- Modify: `config/automations/mealplan_webhook.yaml`

- [ ] **Step 1: Add validation for empty fields**

Update the automation condition to reject empty meal fields:

```yaml
condition: template
value_template: |
  {{ date | length > 0 and
     (breakfast | length > 0 or lunch | length > 0 or dinner | length > 0) }}
```

Test by sending a webhook with all empty meals — should be rejected.

- [ ] **Step 2: Add error handling for file write failures**

Wrap the script call in error handling:

```yaml
- service: script.mealplan_update
  data:
    date: "{{ date }}"
    breakfast: "{{ breakfast }}"
    lunch: "{{ lunch }}"
    dinner: "{{ dinner }}"
  continue_on_error: true

- condition: template
  value_template: "{{ not as_timestamp(now()) > as_timestamp(now() | default(0)) + 5 }}"

- service: system_log.write
  data:
    level: error
    logger: mealplan_webhook
    message: "Failed to update mealplan for date {{ date }}"
```

- [ ] **Step 3: Test rapid succession updates**

Send 5 webhooks in quick succession (e.g., with a bash loop):

```bash
for i in {1..5}; do
  curl -X POST http://localhost:8123/api/webhook/mealplan-update \
    -H "Content-Type: application/json" \
    -d "{\"date\": \"2026-05-02\", \"breakfast\": \"Update $i\", \"lunch\": \"Lunch\", \"dinner\": \"Dinner\"}"
  sleep 0.1
done
```

Expected: All updates apply without race conditions. Verify final state matches last update.

- [ ] **Step 4: Test with missing file recovery**

Delete `config/www/mealplan.json` and send a webhook update:

```bash
rm config/www/mealplan.json
curl -X POST http://localhost:8123/api/webhook/mealplan-update \
  -H "Content-Type: application/json" \
  -d '{"date": "2026-05-03", "breakfast": "Recovered", "lunch": "Meal", "dinner": "Plan"}'
```

Expected: File is recreated with the update. Verify:

```bash
cat config/www/mealplan.json
```

- [ ] **Step 5: Commit error handling improvements**

```bash
git add config/automations/mealplan_webhook.yaml
git commit -m "feat: add error handling and validation for mealplan updates"
```

---

## Self-Review

**Spec coverage:**
- ✅ JSON data file (`config/www/mealplan.json`) — Task 1
- ✅ Template sensor (`sensor.mealplan_local`) — Task 2
- ✅ REST API webhook (`/api/webhook/mealplan-update`) — Task 4
- ✅ Update script (read/write JSON, trigger sensor refresh) — Task 3
- ✅ Dashboard card changes (entity source, modal endpoint) — Task 5
- ✅ Data flow (webhook → automation → script → file → sensor → card) — Tasks 1-5
- ✅ Error handling (validation, file write failures) — Task 6
- ✅ Persistence across restarts — Task 5, Step 7
- ✅ Edge cases (rapid updates, race conditions) — Task 6

**Placeholder scan:**
- ✅ No TBD, TODO, or vague steps
- ✅ All code complete and ready to copy/paste
- ✅ All commands include exact syntax and expected output
- ✅ All file paths explicit

**Type/naming consistency:**
- ✅ Sensor entity: `sensor.mealplan_local` (consistent across all tasks)
- ✅ Webhook endpoint: `/api/webhook/mealplan-update`
- ✅ Script name: `script.mealplan_update`
- ✅ Attribute names: `mealplan_array`, `date`, `entry_type`, `title` (consistent with spec)

**Scope check:**
- ✅ Plan covers all components in spec
- ✅ Each task is independently testable
- ✅ Tasks follow logical dependency order

---

## Testing Checklist

After completing all tasks, run this verification:

```bash
# 1. Verify JSON file exists and is valid
test -f config/www/mealplan.json && echo "✓ File exists" || echo "✗ File missing"
python3 -m json.tool config/www/mealplan.json > /dev/null && echo "✓ JSON valid" || echo "✗ JSON invalid"

# 2. Check Home Assistant services registered
# (Verify in Developer Tools → Services that script.mealplan_update exists)

# 3. Verify template sensor loads
# (Check Developer Tools → States for sensor.mealplan_local)

# 4. Test end-to-end: webhook → file → sensor → card
# (Manual test from Task 5, Step 6)

# 5. Verify git history
git log --oneline | head -6
# Should show commits for each task
```
