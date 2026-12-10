# Local Meal Plan Storage Design

**Date:** 2026-04-27
**Objective:** Replace Mealie integration with local Home Assistant storage for meal planning

---

## Overview

Transition meal plan data from Mealie instance to local Home Assistant storage. Users will edit meals via the existing dashboard card modal interface, with changes persisted to a JSON file that survives Home Assistant restarts.

---

## Data Structure

**File:** `config/www/mealplan.json`

Nested object keyed by ISO date string, with meal types as sub-keys:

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
  }
}
```

**Rationale:**
- O(1) lookup by date
- Prevents duplicate meals for same date/type
- Prevents mealplan_id field duplication (not needed locally)
- Human-readable and editable via File Editor

---

## Components

### 1. JSON Data File
**Path:** `config/www/mealplan.json`

- Single source of truth
- Persists across Home Assistant restarts
- Can be edited directly via File Editor addon if needed
- Initialize with empty object `{}` or sample data

### 2. Template Sensor
**Entity:** `sensor.mealplan_local`

Reads JSON file and exposes as sensor with attributes:
- **State:** "loaded" (fixed value, indicates file was successfully read)
- **Attributes:** Parsed JSON with nested structure, plus `mealplan_array` attribute

The `mealplan_array` attribute transforms nested structure into flat array format expected by card template:

```python
[
  {"date": "2026-04-27", "entry_type": "breakfast", "title": "Pancakes"},
  {"date": "2026-04-27", "entry_type": "lunch", "title": "Sandwich"},
  {"date": "2026-04-27", "entry_type": "dinner", "title": "Pasta"},
  ...
]
```

**Implementation:** YAML-based template sensor reading local file

### 3. REST API Endpoint (Automation + Script)
**Trigger:** HTTP POST to `/api/webhook/mealplan-update`

**Payload format:**
```json
{
  "date": "2026-04-27",
  "breakfast": "Pancakes",
  "lunch": "Sandwich",
  "dinner": "Pasta"
}
```

**Behavior:**
1. Receive POST from card modal
2. Read current `config/www/mealplan.json`
3. Update nested structure for the requested date
4. Write file back to disk
5. Trigger `sensor.mealplan_local` update
6. Return success/error response

**Implementation:** YAML automation + shell command script

### 4. Updated Dashboard Card

**File:** Living room lights card (or wherever it's stored)

**Changes:**
- Entity source: `sensor.mealie_mealplan_json` → `sensor.mealplan_local`
- Jinja template: Adjust to read `mealplan_array` attribute (or use Jinja to convert nested structure)
- Modal save handler: Update POST endpoint from Mealie API to Home Assistant webhook

---

## Data Flow

```
User edits meal in card modal
    ↓
Modal submits POST to /api/webhook/mealplan-update
    ↓
Automation catches webhook request
    ↓
Script updates config/www/mealplan.json
    ↓
Automation triggers sensor.mealplan_local refresh
    ↓
Card reads updated sensor attributes
    ↓
Modal closes, card displays new data
```

---

## Error Handling

- **File write failure:** Return HTTP 500, log error
- **Invalid payload:** Return HTTP 400, reject request
- **Sensor refresh timeout:** Retry sensor update, notify user if repeated failure
- **Missing file:** Initialize with empty object on first POST

---

## Testing Strategy

1. Manual: Edit a meal via modal, verify JSON file updated
2. Manual: Restart Home Assistant, verify data persists
3. Manual: Check sensor state and attributes in Developer Tools
4. Edge case: Edit multiple meals in quick succession (no race conditions)

---

## Migration Path

1. Create new sensor and webhook
2. Keep Mealie sensor in place temporarily
3. Update card to read new sensor
4. Remove Mealie integration once verified working

---

## Notes

- No external dependencies beyond Home Assistant
- File operations use Home Assistant's native capabilities
- Modal logic reuses existing edit workflow (minimal JS changes)
- Mealie integration can remain active for reference (won't interfere)
