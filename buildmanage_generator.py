import json
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import norm

# ============================================================
# 1. GLOBAL SETTINGS
# ============================================================

SEED = 42
N_PROJECTS = 10_000
N_SNAPSHOTS = 8
N_ROWS = N_PROJECTS * N_SNAPSHOTS

OUTPUT_DIR = Path("buildmanage_output")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

SNAPSHOT_FILE = OUTPUT_DIR / "buildmanage_ethiopia_synthetic_80000.csv"
PROJECT_FILE = OUTPUT_DIR / "buildmanage_projects_10000.csv"
PARAMETERS_FILE = OUTPUT_DIR / "buildmanage_generation_parameters.json"
VALIDATION_FILE = OUTPUT_DIR / "buildmanage_data_validation.txt"

rng = np.random.default_rng(SEED)


# ============================================================
# 2. PROJECT TYPES & TARGET PORTFOLIO PROPORTIONS
# ============================================================

PROJECT_TYPES = [
    "Residential buildings",
    "Commercial buildings",
    "Road construction",
    "Schools",
    "Hospitals and health centres",
    "Water supply and sanitation",
    "Public and government buildings",
]

EXPECTED_TYPE_TOTALS = {
    "Residential buildings": 2800,
    "Commercial buildings": 1200,
    "Road construction": 1600,
    "Schools": 1200,
    "Hospitals and health centres": 700,
    "Water supply and sanitation": 1000,
    "Public and government buildings": 1500,
}


# ============================================================
# 3. 22-TOWN ALLOCATION MATRIX (ETHIOPIAN REGIONAL CORRIDORS)
# ============================================================

ORIGINAL_MATRIX = {
    ("Afar", "Semera"): [109, 43, 85, 61, 27, 58, 67],
    ("Amhara", "Bahir Dar"): [187, 92, 88, 75, 53, 53, 102],
    ("Amhara", "Gondar"): [138, 51, 67, 59, 32, 37, 66],
    ("Amhara", "Dessie"): [113, 46, 65, 48, 28, 41, 59],
    ("Amhara", "Debre Berhan"): [113, 43, 62, 51, 27, 38, 66],
    ("Benishangul-Gumuz", "Asosa"): [95, 41, 82, 48, 23, 52, 59],
    ("Central Ethiopia", "Hosaena"): [187, 73, 98, 84, 45, 63, 100],
    ("Gambella", "Gambella"): [92, 33, 67, 40, 21, 47, 50],
    ("Harari", "Harar"): [98, 48, 51, 42, 26, 31, 54],
    ("Oromia", "Adama"): [230, 109, 110, 77, 50, 60, 114],
    ("Oromia", "Jimma"): [126, 54, 73, 54, 33, 44, 66],
    ("Oromia", "Bishoftu"): [156, 77, 67, 52, 36, 41, 71],
    ("Sidama", "Hawassa"): [235, 105, 111, 95, 62, 70, 122],
    ("Somali", "Jigjiga"): [131, 62, 91, 56, 33, 55, 72],
    ("Somali", "Gode"): [73, 30, 60, 35, 18, 41, 43],
    ("South Ethiopia", "Wolaita Sodo"): [234, 95, 117, 100, 59, 78, 117],
    ("South West Ethiopia Peoples' Region", "Bonga"): [198, 74, 133, 94, 50, 91, 110],
    ("Tigray", "Mekelle"): [137, 65, 76, 62, 38, 43, 79],
    ("Tigray", "Adigrat"): [79, 32, 56, 35, 22, 32, 44],
    ("Tigray", "Axum"): [69, 27, 41, 32, 17, 25, 39],
}

NEW_TOWN_ALLOCATIONS = {
    ("Addis Ababa", "Addis Ababa"): [182, 78, 104, 78, 46, 65, 97],
    ("Dire Dawa", "Dire Dawa"): [98, 42, 56, 42, 24, 35, 53],
}


# ============================================================
# 4. ETHIOPIAN REGIONAL MARKET ANALYSIS (22 CITIES)
# ============================================================
# Zero-centered risk_shift / delay_shift so major supply hubs
# (Adama, Bishoftu, Debre Berhan, Hawassa) have lower overrun risk,
# while peripheral logistics corridors (Semera, Asosa, Gambella, Gode)
# have higher haulage & supply-chain exposure.

ETHIOPIAN_MARKET_INDICES = {
    "Addis Ababa":   {"material_index": 0.99, "labor_index": 1.20, "equipment_index": 0.98, "overhead_index": 1.10, "risk_shift": -0.01, "delay_shift": 0.01},
    "Adama":         {"material_index": 0.95, "labor_index": 1.04, "equipment_index": 0.96, "overhead_index": 0.97, "risk_shift": -0.04, "delay_shift": -0.04},
    "Bishoftu":      {"material_index": 0.96, "labor_index": 1.06, "equipment_index": 0.97, "overhead_index": 0.99, "risk_shift": -0.03, "delay_shift": -0.03},
    "Dire Dawa":     {"material_index": 0.98, "labor_index": 1.05, "equipment_index": 1.01, "overhead_index": 1.03, "risk_shift": -0.01, "delay_shift": 0.00},
    "Hawassa":       {"material_index": 1.01, "labor_index": 0.99, "equipment_index": 1.01, "overhead_index": 0.99, "risk_shift": -0.02, "delay_shift": -0.02},
    "Bahir Dar":     {"material_index": 1.03, "labor_index": 0.97, "equipment_index": 1.03, "overhead_index": 1.00, "risk_shift": 0.00,  "delay_shift": 0.00},
    "Debre Berhan":  {"material_index": 0.96, "labor_index": 0.95, "equipment_index": 0.98, "overhead_index": 0.96, "risk_shift": -0.03, "delay_shift": -0.02},
    "Harar":         {"material_index": 1.02, "labor_index": 1.01, "equipment_index": 1.03, "overhead_index": 1.02, "risk_shift": 0.00,  "delay_shift": 0.00},
    "Jimma":         {"material_index": 1.05, "labor_index": 0.94, "equipment_index": 1.05, "overhead_index": 1.01, "risk_shift": 0.01,  "delay_shift": 0.02},
    "Hosaena":       {"material_index": 1.02, "labor_index": 0.93, "equipment_index": 1.02, "overhead_index": 0.98, "risk_shift": -0.01, "delay_shift": 0.00},
    "Wolaita Sodo":  {"material_index": 1.04, "labor_index": 0.92, "equipment_index": 1.04, "overhead_index": 0.99, "risk_shift": 0.00,  "delay_shift": 0.01},
    "Dessie":        {"material_index": 1.05, "labor_index": 0.95, "equipment_index": 1.05, "overhead_index": 1.01, "risk_shift": 0.01,  "delay_shift": 0.02},
    "Gondar":        {"material_index": 1.08, "labor_index": 0.96, "equipment_index": 1.07, "overhead_index": 1.03, "risk_shift": 0.02,  "delay_shift": 0.03},
    "Mekelle":       {"material_index": 1.10, "labor_index": 0.98, "equipment_index": 1.09, "overhead_index": 1.05, "risk_shift": 0.02,  "delay_shift": 0.03},
    "Adigrat":       {"material_index": 1.12, "labor_index": 0.96, "equipment_index": 1.11, "overhead_index": 1.06, "risk_shift": 0.03,  "delay_shift": 0.04},
    "Axum":          {"material_index": 1.13, "labor_index": 0.95, "equipment_index": 1.12, "overhead_index": 1.07, "risk_shift": 0.03,  "delay_shift": 0.04},
    "Bonga":         {"material_index": 1.11, "labor_index": 0.92, "equipment_index": 1.10, "overhead_index": 1.05, "risk_shift": 0.02,  "delay_shift": 0.05},
    "Jigjiga":       {"material_index": 1.13, "labor_index": 1.00, "equipment_index": 1.12, "overhead_index": 1.07, "risk_shift": 0.03,  "delay_shift": 0.04},
    "Semera":        {"material_index": 1.16, "labor_index": 1.02, "equipment_index": 1.15, "overhead_index": 1.10, "risk_shift": 0.04,  "delay_shift": 0.05},
    "Asosa":         {"material_index": 1.17, "labor_index": 0.97, "equipment_index": 1.16, "overhead_index": 1.10, "risk_shift": 0.04,  "delay_shift": 0.05},
    "Gambella":      {"material_index": 1.19, "labor_index": 0.98, "equipment_index": 1.17, "overhead_index": 1.12, "risk_shift": 0.05,  "delay_shift": 0.06},
    "Gode":          {"material_index": 1.22, "labor_index": 1.01, "equipment_index": 1.20, "overhead_index": 1.14, "risk_shift": 0.06,  "delay_shift": 0.07},
}


def largest_remainder(values, target_total):
    """Convert proportional values to integers with an exact total."""
    values = np.asarray(values, dtype=float)
    base = np.floor(values).astype(int)
    remaining = int(target_total - base.sum())
    fractions = values - base
    order = np.argsort(-fractions)
    for index in order[:remaining]:
        base[index] += 1
    return base


def build_allocation_matrix():
    """Scale 20-town allocation to 90% and add Addis Ababa + Dire Dawa preserving type totals."""
    new_matrix = {}
    new_type_totals = np.sum(np.array(list(NEW_TOWN_ALLOCATIONS.values())), axis=0)

    for column_index, ptype in enumerate(PROJECT_TYPES):
        original_values = np.array([counts[column_index] for counts in ORIGINAL_MATRIX.values()])
        required_old_total = EXPECTED_TYPE_TOTALS[ptype] - int(new_type_totals[column_index])
        scaled_values = original_values * 0.90
        adjusted_values = largest_remainder(scaled_values, required_old_total)

        for town_index, town_key in enumerate(ORIGINAL_MATRIX):
            if town_key not in new_matrix:
                new_matrix[town_key] = [0] * len(PROJECT_TYPES)
            new_matrix[town_key][column_index] = int(adjusted_values[town_index])

    for town_key, counts in NEW_TOWN_ALLOCATIONS.items():
        new_matrix[town_key] = counts.copy()

    return new_matrix


ALLOCATION_MATRIX = build_allocation_matrix()
EXPECTED_TOWN_TOTALS = {town: int(sum(counts)) for town, counts in ALLOCATION_MATRIX.items()}


# ============================================================
# 5. REALISTIC ETHIOPIAN PROJECT-TYPE SPECS (ETB)
# ============================================================
# Calibrated to realistic Ethiopian municipal, regional & private projects
# (avoiding multi-billion mega-highway distortion):
#   Residential: 5M - 45M (median 14M)
#   Schools: 8M - 55M (median 20M)
#   Public & Gov: 15M - 120M (median 38M)
#   Water Supply: 15M - 140M (median 42M)
#   Hospitals/Health: 12M - 160M (median 48M)
#   Commercial: 22M - 220M (median 65M)
#   Roads (5-25km urban/feeder): 35M - 350M (median 110M)

SPECS = {
    "Residential buildings": {
        "budget_median": 14_000_000,
        "budget_sigma": 0.45,
        "budget_min": 5_000_000,
        "budget_max": 45_000_000,
        "duration_base": 330,
        "duration_min": 180,
        "duration_max": 580,
        "moderate_overrun_median": 0.11,
        "major_overrun_median": 0.28,
        "moderate_delay_median": 0.11,
        "severe_delay_median": 0.34,
        "cost_share_mean": [0.58, 0.20, 0.08, 0.14],
        "curve_exponents": [0.88, 1.04, 0.72, 1.12],
        "inflation_sensitivity": 0.040,
        "standby_sensitivity": 0.020,
    },
    "Commercial buildings": {
        "budget_median": 65_000_000,
        "budget_sigma": 0.48,
        "budget_min": 22_000_000,
        "budget_max": 220_000_000,
        "duration_base": 540,
        "duration_min": 330,
        "duration_max": 900,
        "moderate_overrun_median": 0.14,
        "major_overrun_median": 0.34,
        "moderate_delay_median": 0.14,
        "severe_delay_median": 0.40,
        "cost_share_mean": [0.56, 0.19, 0.11, 0.14],
        "curve_exponents": [0.92, 1.06, 0.78, 1.18],
        "inflation_sensitivity": 0.055,
        "standby_sensitivity": 0.028,
    },
    "Road construction": {
        "budget_median": 110_000_000,
        "budget_sigma": 0.48,
        "budget_min": 35_000_000,
        "budget_max": 350_000_000,
        "duration_base": 620,
        "duration_min": 360,
        "duration_max": 1020,
        "moderate_overrun_median": 0.13,
        "major_overrun_median": 0.32,
        "moderate_delay_median": 0.13,
        "severe_delay_median": 0.38,
        "cost_share_mean": [0.41, 0.14, 0.33, 0.12],
        "curve_exponents": [0.80, 0.96, 0.68, 1.05],
        "inflation_sensitivity": 0.050,
        "standby_sensitivity": 0.040,
    },
    "Schools": {
        "budget_median": 20_000_000,
        "budget_sigma": 0.40,
        "budget_min": 8_000_000,
        "budget_max": 55_000_000,
        "duration_base": 340,
        "duration_min": 210,
        "duration_max": 520,
        "moderate_overrun_median": 0.10,
        "major_overrun_median": 0.26,
        "moderate_delay_median": 0.10,
        "severe_delay_median": 0.30,
        "cost_share_mean": [0.58, 0.20, 0.08, 0.14],
        "curve_exponents": [0.86, 1.02, 0.74, 1.10],
        "inflation_sensitivity": 0.038,
        "standby_sensitivity": 0.018,
    },
    "Hospitals and health centres": {
        "budget_median": 48_000_000,
        "budget_sigma": 0.50,
        "budget_min": 12_000_000,
        "budget_max": 160_000_000,
        "duration_base": 480,
        "duration_min": 270,
        "duration_max": 840,
        "moderate_overrun_median": 0.14,
        "major_overrun_median": 0.35,
        "moderate_delay_median": 0.15,
        "severe_delay_median": 0.42,
        "cost_share_mean": [0.55, 0.19, 0.11, 0.15],
        "curve_exponents": [0.95, 1.08, 0.80, 1.22],
        "inflation_sensitivity": 0.058,
        "standby_sensitivity": 0.025,
    },
    "Water supply and sanitation": {
        "budget_median": 42_000_000,
        "budget_sigma": 0.48,
        "budget_min": 15_000_000,
        "budget_max": 140_000_000,
        "duration_base": 450,
        "duration_min": 270,
        "duration_max": 780,
        "moderate_overrun_median": 0.15,
        "major_overrun_median": 0.36,
        "moderate_delay_median": 0.16,
        "severe_delay_median": 0.45,
        "cost_share_mean": [0.53, 0.17, 0.17, 0.13],
        "curve_exponents": [0.83, 1.00, 0.71, 1.14],
        "inflation_sensitivity": 0.050,
        "standby_sensitivity": 0.032,
    },
    "Public and government buildings": {
        "budget_median": 38_000_000,
        "budget_sigma": 0.45,
        "budget_min": 15_000_000,
        "budget_max": 120_000_000,
        "duration_base": 440,
        "duration_min": 270,
        "duration_max": 750,
        "moderate_overrun_median": 0.13,
        "major_overrun_median": 0.32,
        "moderate_delay_median": 0.13,
        "severe_delay_median": 0.38,
        "cost_share_mean": [0.57, 0.19, 0.09, 0.15],
        "curve_exponents": [0.90, 1.05, 0.76, 1.15],
        "inflation_sensitivity": 0.045,
        "standby_sensitivity": 0.024,
    },
}


# ============================================================
# 6. VALIDATE ALLOCATION MATRIX
# ============================================================

def validate_allocation_matrix():
    if len(ALLOCATION_MATRIX) != 22:
        raise ValueError("Expected exactly 22 towns.")
    if sum(EXPECTED_TOWN_TOTALS.values()) != N_PROJECTS:
        raise ValueError("Town totals do not equal 10,000.")

    for town, counts in ALLOCATION_MATRIX.items():
        if len(counts) != 7 or any(int(x) < 0 for x in counts) or sum(counts) != EXPECTED_TOWN_TOTALS[town]:
            raise ValueError(f"{town}: invalid allocation.")

    column_totals = np.sum(np.array(list(ALLOCATION_MATRIX.values())), axis=0)
    for index, ptype in enumerate(PROJECT_TYPES):
        if int(column_totals[index]) != EXPECTED_TYPE_TOTALS[ptype]:
            raise ValueError(f"{ptype}: allocation total mismatch.")

    print("Allocation matrix validation: PASSED (22 towns x 7 types = 10,000 projects)")


def create_project_slots():
    slots = []
    for (region, city), counts in ALLOCATION_MATRIX.items():
        for ptype, count in zip(PROJECT_TYPES, counts):
            slots.extend([(region, city, ptype)] * int(count))
    rng.shuffle(slots)
    return slots


# ============================================================
# 7. BALANCED REGIONAL & PROJECT-TYPE COST/RISK MODEL
# ============================================================

def compute_regional_project_shares_and_index(spec, city_market):
    """
    Combine project-type BOQ baseline shares with Ethiopian regional
    component indices (material, labor, equipment, overhead) to derive:
    1) Weighted regional market_cost_index for this specific (city, project_type)
    2) Adjusted planned category shares reflecting local price structure
    """
    base_shares = np.array(spec["cost_share_mean"], dtype=float)
    regional_factors = np.array([
        city_market["material_index"],
        city_market["labor_index"],
        city_market["equipment_index"],
        city_market["overhead_index"],
    ], dtype=float)

    weighted_components = base_shares * regional_factors
    market_cost_index = float(np.sum(weighted_components))
    regional_mean_shares = weighted_components / market_cost_index

    planned_shares = rng.dirichlet(regional_mean_shares * 60.0)
    return round(market_cost_index, 4), planned_shares


def sample_overrun_from_uniform(u, spec):
    """
    Balanced 4-regime outcome mixture:
    - Cost savings (under budget):  20% (-12% to -2%)
    - Near / on budget:             35% (-2% to +6%)
    - Moderate overrun:             30% (centered at spec moderate_overrun_median)
    - Major overrun:                15% (centered at spec major_overrun_median)
    """
    if u < 0.20:
        q = u / 0.20
        return -0.12 + 0.10 * q
    elif u < 0.55:
        q = (u - 0.20) / 0.35
        return -0.02 + 0.08 * q
    elif u < 0.85:
        q = np.clip((u - 0.55) / 0.30, 1e-5, 1 - 1e-5)
        return spec["moderate_overrun_median"] * np.exp(0.24 * norm.ppf(q))
    else:
        q = np.clip((u - 0.85) / 0.15, 1e-5, 1 - 1e-5)
        return np.clip(spec["major_overrun_median"] * np.exp(0.28 * norm.ppf(q)), 0.20, 0.70)


def sample_delay_from_uniform(u, spec):
    """
    Balanced 3-regime schedule mixture:
    - Early / on-time:   25% (-10% to +3%)
    - Moderate delay:    55% (centered at spec moderate_delay_median)
    - Severe delay:      20% (centered at spec severe_delay_median)
    """
    if u < 0.25:
        q = u / 0.25
        return -0.10 + 0.13 * q
    elif u < 0.80:
        q = np.clip((u - 0.25) / 0.55, 1e-5, 1 - 1e-5)
        return spec["moderate_delay_median"] * np.exp(0.28 * norm.ppf(q))
    else:
        q = np.clip((u - 0.80) / 0.20, 1e-5, 1 - 1e-5)
        return np.clip(spec["severe_delay_median"] * np.exp(0.30 * norm.ppf(q)), 0.22, 0.85)


def generate_project_risks(spec, city_market):
    rho = 0.48
    z_cost = rng.normal()
    z_delay = rho * z_cost + np.sqrt(1 - rho ** 2) * rng.normal()

    u_cost = float(norm.cdf(z_cost))
    u_delay = float(norm.cdf(z_delay))

    overrun = sample_overrun_from_uniform(u_cost, spec) + city_market["risk_shift"]
    delay = sample_delay_from_uniform(u_delay, spec) + city_market["delay_shift"]

    scope_shock = rng.normal(0.0, 0.018)
    delay_overhead = max(0.0, delay) * spec["standby_sensitivity"] * 1.1
    effective_overrun = np.clip(overrun + scope_shock + delay_overhead, -0.14, 0.80)
    effective_delay = np.clip(delay, -0.12, 0.90)

    return float(effective_overrun), float(effective_delay)


# ============================================================
# 8. PLANNED PROGRESS CURVE & 8 STRUCTURED LIFECYCLE STAGES
# ============================================================

def planned_time_fraction(progress_fraction):
    p = np.clip(progress_fraction, 0.0, 1.0)
    return 0.55 * p + 0.45 * (0.5 - 0.5 * np.cos(np.pi * p))


STAGE_WINDOWS = [
    (0.03, 0.11),  # Stage 1: Mobilization & Site Clearing
    (0.13, 0.23),  # Stage 2: Excavation & Substructure
    (0.25, 0.37),  # Stage 3: Primary Structure / Earthworks
    (0.39, 0.51),  # Stage 4: Superstructure / Base Course
    (0.53, 0.65),  # Stage 5: Envelope / Utility Rough-in
    (0.67, 0.77),  # Stage 6: MEP / Surfacing
    (0.79, 0.89),  # Stage 7: Finishes & Fixtures
    (0.91, 0.98),  # Stage 8: Commissioning & Pre-Handover
]


def generate_progress_values():
    """Generate 8 distinct, strictly increasing lifecycle progress snapshots."""
    progress = np.array([rng.uniform(lo, hi) for lo, hi in STAGE_WINDOWS], dtype=float)
    progress = np.round(progress * 100.0, 2)
    for i in range(1, len(progress)):
        if progress[i] <= progress[i - 1]:
            progress[i] = round(progress[i - 1] + 0.25, 2)
    return np.clip(progress / 100.0, 0.01, 0.985)


# ============================================================
# 9. ANALYTICAL SNAPSHOT COST-VARIATION ENGINE (EVM + REGIONAL + STAGE)
# ============================================================

def generate_expenditure_snapshots(
    actual_final_cost,
    approved_budget,
    progress_values,
    elapsed_values,
    schedule_variances,
    planned_duration,
    planned_shares,
    spec,
    city_market,
):
    """
    Compute 8 cumulative expenditure snapshots per project using:
    1) Project-type-specific S-curve exponents (material, labor, equipment, other)
    2) Regional cost pressure (material_index, labor_index, equipment_index, overhead_index)
    3) Schedule-slippage prolongation cost (equipment standby & site overhead when behind schedule)
    4) Elapsed-time ETB inflation drift scaled by project inflation_sensitivity
    5) Strict monotonic convergence toward actual_final_cost_etb
    """
    cumulative = np.zeros((N_SNAPSHOTS, 4), dtype=float)
    previous = np.zeros(4, dtype=float)

    mat_exp, lab_exp, eq_exp, oth_exp = spec["curve_exponents"]

    regional_weights = np.array([
        city_market["material_index"],
        city_market["labor_index"],
        city_market["equipment_index"],
        city_market["overhead_index"],
    ], dtype=float)
    weighted_shares = planned_shares * regional_weights
    weighted_shares = weighted_shares / weighted_shares.sum()
    final_category_totals = actual_final_cost * weighted_shares

    for i, progress in enumerate(progress_values):
        p = float(progress)
        elapsed_frac = float(np.clip(elapsed_values[i] / max(planned_duration, 1), 0.0, 1.5))
        delay_ratio = float(max(0.0, schedule_variances[i]) / max(planned_duration, 1))
        years_elapsed = float(elapsed_values[i]) / 365.0

        base_curves = np.array([
            p ** mat_exp,
            0.55 * (p ** lab_exp) + 0.45 * (0.5 - 0.5 * np.cos(np.pi * p)),
            1.0 - (1.0 - p) ** (1.0 / max(eq_exp, 0.35)),
            0.55 * (p ** oth_exp) + 0.45 * min(elapsed_frac, 1.0),
        ])

        inflation_factor = 1.0 + min(0.06, years_elapsed * spec["inflation_sensitivity"] * 0.25)
        prolongation_factors = np.array([
            inflation_factor,
            1.0 + delay_ratio * spec["standby_sensitivity"] * 0.8 + min(0.03, years_elapsed * 0.012),
            1.0 + delay_ratio * spec["standby_sensitivity"] * 1.5,
            1.0 + delay_ratio * spec["standby_sensitivity"] * 1.1,
        ])

        stage_curve = np.clip(base_curves * prolongation_factors, 0.0, 0.992)
        current = final_category_totals * stage_curve

        current = np.maximum(current, previous + 250.0)
        current = np.minimum(current, final_category_totals * 0.996)

        cumulative[i] = current
        previous = current.copy()

    return cumulative


# ============================================================
# 10. MAIN DATA GENERATION (10K PROJECTS + 80K SNAPSHOTS)
# ============================================================

def generate_dataset():
    validate_allocation_matrix()
    project_slots = create_project_slots()

    snapshot_records = []
    project_records = []

    for project_index, (region, city, ptype) in enumerate(project_slots):
        spec = SPECS[ptype]
        city_market = ETHIOPIAN_MARKET_INDICES[city]
        project_id = f"PRJ-{project_index + 1:05d}"

        # A. Analytical regional + project-type cost index & shares
        market_cost_index, planned_shares = compute_regional_project_shares_and_index(spec, city_market)

        # B. Market-adjusted approved budget (ETB)
        raw_budget = rng.lognormal(mean=np.log(spec["budget_median"]), sigma=spec["budget_sigma"])
        approved_budget = float(
            np.round(
                np.clip(
                    raw_budget * market_cost_index,
                    spec["budget_min"] * market_cost_index,
                    spec["budget_max"] * market_cost_index,
                ),
                -3,
            )
        )

        # C. Planned duration (Bromilow budget-time scaling)
        budget_ratio = approved_budget / (spec["budget_median"] * market_cost_index)
        duration_noise = rng.lognormal(0.0, 0.09)
        planned_duration = int(
            np.clip(
                np.round(spec["duration_base"] * (budget_ratio ** 0.32) * duration_noise),
                spec["duration_min"],
                spec["duration_max"],
            )
        )

        # D. Market-linked project risks, final duration & final cost
        overrun_rate, delay_rate = generate_project_risks(spec, city_market)
        actual_final_cost = float(np.round(approved_budget * (1.0 + overrun_rate), -3))
        if actual_final_cost <= 0:
            raise ValueError("Generated non-positive final cost.")

        actual_duration_days = max(120, int(round(planned_duration * (1.0 + delay_rate))))
        schedule_delay_days = actual_duration_days - planned_duration
        cost_overrun_pct = round(((actual_final_cost - approved_budget) / approved_budget) * 100.0, 2)

        # E. Eight structured lifecycle snapshots
        progress_values = generate_progress_values()
        elapsed_values = []
        previous_elapsed = 0

        for progress in progress_values:
            planned_fraction = planned_time_fraction(progress)
            expected_elapsed = planned_duration * planned_fraction
            actual_elapsed = expected_elapsed * (1.0 + delay_rate) * rng.lognormal(0.0, 0.014)
            elapsed = max(int(round(actual_elapsed)), previous_elapsed + 1)
            elapsed_values.append(elapsed)
            previous_elapsed = elapsed

        elapsed_values = np.array(elapsed_values, dtype=int)
        expected_elapsed_values = np.array([planned_duration * planned_time_fraction(p) for p in progress_values])
        schedule_variances = np.round(elapsed_values - expected_elapsed_values).astype(int)

        # F. Analytical snapshot expenditure (EVM + Regional + Stage + Schedule Coupling)
        cumulative_costs = generate_expenditure_snapshots(
            actual_final_cost=actual_final_cost,
            approved_budget=approved_budget,
            progress_values=progress_values,
            elapsed_values=elapsed_values,
            schedule_variances=schedule_variances,
            planned_duration=planned_duration,
            planned_shares=planned_shares,
            spec=spec,
            city_market=city_market,
        )

        # G. 15-column project-level record (10,000 unique projects)
        project_records.append({
            "project_id": project_id,
            "project_type": ptype,
            "region": region,
            "city": city,
            "approved_budget_etb": approved_budget,
            "planned_duration_days": planned_duration,
            "market_cost_index": market_cost_index,
            "planned_material_share": round(float(planned_shares[0]), 4),
            "planned_labor_share": round(float(planned_shares[1]), 4),
            "planned_equipment_share": round(float(planned_shares[2]), 4),
            "planned_other_share": round(float(planned_shares[3]), 4),
            "actual_duration_days": actual_duration_days,
            "schedule_delay_days": schedule_delay_days,
            "cost_overrun_pct": cost_overrun_pct,
            "actual_final_cost_etb": actual_final_cost,
        })

        # H. 8 snapshot records per project (80,000 rows, 16 columns)
        for i in range(N_SNAPSHOTS):
            material_cost = float(cumulative_costs[i, 0])
            labor_cost = float(cumulative_costs[i, 1])
            equipment_cost = float(cumulative_costs[i, 2])
            other_cost = float(cumulative_costs[i, 3])
            actual_cost_to_date = material_cost + labor_cost + equipment_cost + other_cost

            snapshot_records.append({
                "project_id": project_id,
                "snapshot_month": i + 1,
                "project_type": ptype,
                "region": region,
                "city": city,
                "approved_budget_etb": approved_budget,
                "planned_duration_days": planned_duration,
                "elapsed_days": int(elapsed_values[i]),
                "progress_pct": round(float(progress_values[i] * 100.0), 2),
                "material_cost_to_date_etb": round(material_cost, 2),
                "labor_cost_to_date_etb": round(labor_cost, 2),
                "equipment_cost_to_date_etb": round(equipment_cost, 2),
                "other_cost_to_date_etb": round(other_cost, 2),
                "actual_cost_to_date_etb": round(actual_cost_to_date, 2),
                "schedule_variance_days": int(schedule_variances[i]),
                "actual_final_cost_etb": actual_final_cost,
            })

    return pd.DataFrame(snapshot_records), pd.DataFrame(project_records)


# ============================================================
# 11. DATASET VALIDATION
# ============================================================

def validate_dataset(df, projects):
    checks = []

    def check(name, condition, detail=""):
        passed = bool(condition)
        checks.append((name, passed, detail))
        print(f"[{'PASS' if passed else 'FAIL'}] {name}")
        if not passed:
            raise AssertionError(f"Validation failed: {name}. {detail}")

    check("80,000 snapshot rows", len(df) == N_ROWS, f"Found {len(df)} rows.")
    check("10,000 unique projects", df["project_id"].nunique() == N_PROJECTS)
    check("22 towns", df["city"].nunique() == 22)
    check("7 project types", df["project_type"].nunique() == 7)
    check("16 snapshot columns", len(df.columns) == 16)
    check("10,000 project-level records", len(projects) == N_PROJECTS)
    check("15 project-level columns", len(projects.columns) == 15, f"Found {len(projects.columns)} columns.")
    check("No missing values in snapshots", not df.isna().any().any())
    check("No missing values in projects", not projects.isna().any().any())
    check("Positive approved budgets", (df["approved_budget_etb"] > 0).all())
    check("Positive final costs", (df["actual_final_cost_etb"] > 0).all())
    check("Progress between 0 and 100", df["progress_pct"].between(0, 100).all())
    check("All snapshots below 100% completion", (df["progress_pct"] < 100).all())
    check("Exactly eight snapshots per project", (df.groupby("project_id").size() == 8).all())
    check("Final cost constant within each project", (df.groupby("project_id")["actual_final_cost_etb"].nunique() == 1).all())

    share_sum = projects[["planned_material_share", "planned_labor_share", "planned_equipment_share", "planned_other_share"]].sum(axis=1)
    check("Planned cost shares sum to 1.0", np.allclose(share_sum, 1.0, atol=0.002))

    gode_idx = projects.loc[projects["city"] == "Gode", "market_cost_index"].mean()
    adama_idx = projects.loc[projects["city"] == "Adama", "market_cost_index"].mean()
    check("Regional cost variation captured (Gode > Adama)", gode_idx > adama_idx, f"Gode={gode_idx:.3f}, Adama={adama_idx:.3f}")

    road_eq = projects.loc[projects["project_type"] == "Road construction", "planned_equipment_share"].mean()
    res_eq = projects.loc[projects["project_type"] == "Residential buildings", "planned_equipment_share"].mean()
    check("Project-type cost share variation (Roads > Residential equip)", road_eq > res_eq, f"Roads={road_eq:.3f}, Res={res_eq:.3f}")

    town_counts = projects.groupby(["region", "city"]).size().to_dict()
    check("Exact 22-town project counts", all(town_counts.get(town, 0) == exp for town, exp in EXPECTED_TOWN_TOTALS.items()))

    type_counts = projects["project_type"].value_counts().to_dict()
    check("Exact seven project-type totals", all(type_counts.get(pt, 0) == exp for pt, exp in EXPECTED_TYPE_TOTALS.items()))

    actual_matrix = pd.crosstab([projects["region"], projects["city"]], projects["project_type"])
    matrix_correct = all(
        int(actual_matrix.loc[town, ptype]) == expected_counts[idx]
        for town, expected_counts in ALLOCATION_MATRIX.items()
        for idx, ptype in enumerate(PROJECT_TYPES)
    )
    check("Exact 22-town x 7-type allocation matrix", matrix_correct)

    category_columns = [
        "material_cost_to_date_etb",
        "labor_cost_to_date_etb",
        "equipment_cost_to_date_etb",
        "other_cost_to_date_etb",
    ]
    check(
        "Total expenditure equals category sum",
        np.allclose(df[category_columns].sum(axis=1), df["actual_cost_to_date_etb"], rtol=1e-8, atol=0.05),
    )

    ordered = df.sort_values(["project_id", "snapshot_month"])
    monotonic = all(
        not (ordered.groupby("project_id")[col].diff().dropna() < -0.01).any()
        for col in category_columns + ["actual_cost_to_date_etb"]
    )
    check("Cumulative expenditure strictly non-decreasing", monotonic)
    check("Cumulative expenditure below final cost", (df["actual_cost_to_date_etb"] <= df["actual_final_cost_etb"] + 0.05).all())
    check("Elapsed days increase within projects", (ordered.groupby("project_id")["elapsed_days"].diff().dropna() > 0).all())
    check("Physical progress increases within projects", (ordered.groupby("project_id")["progress_pct"].diff().dropna() > 0).all())

    stage8 = ordered[ordered["snapshot_month"] == 8]
    burn_ratio = stage8["actual_cost_to_date_etb"] / stage8["approved_budget_etb"]
    final_ratio = stage8["actual_final_cost_etb"] / stage8["approved_budget_etb"]
    evm_corr = float(np.corrcoef(burn_ratio, final_ratio)[0, 1])
    check("EVM expenditure-to-final-cost correlation > 0.90", evm_corr > 0.90, f"corr={evm_corr:.4f}")

    overrun_ratio = projects["actual_final_cost_etb"] / projects["approved_budget_etb"]
    savings_count = int((overrun_ratio < 0.98).sum())
    near_budget_count = int(overrun_ratio.between(0.98, 1.06).sum())
    overrun_count = int((overrun_ratio > 1.06).sum())
    check("Balanced cost savings (>=12%)", savings_count >= 1200, f"savings={savings_count}")
    check("Balanced near-budget (>=25%)", near_budget_count >= 2500, f"near_budget={near_budget_count}")
    check("Balanced cost overruns (>=35%)", overrun_count >= 3500, f"overrun={overrun_count}")

    report_lines = [
        "BUILDMANAGE DATA VALIDATION REPORT",
        "=" * 60,
        f"Snapshot rows: {len(df)}",
        f"Unique projects: {df['project_id'].nunique()} ({len(projects.columns)} columns)",
        f"Towns: {df['city'].nunique()} | Project types: {df['project_type'].nunique()}",
        f"Stage-8 EVM spend/final-cost correlation: {evm_corr:.4f}",
        "",
        "VALIDATION CHECKS",
        "-" * 60,
        *[f"{'PASS' if p else 'FAIL'}: {n} {d}" for n, p, d in checks],
        "",
        "COST SUMMARY",
        "-" * 60,
        f"Savings (<98%): {savings_count} | Near budget (98%-106%): {near_budget_count} | Overrun (>106%): {overrun_count}",
        f"Mean approved budget: {projects['approved_budget_etb'].mean():,.2f} ETB",
        f"Mean final cost: {projects['actual_final_cost_etb'].mean():,.2f} ETB",
        f"Mean final cost / budget: {overrun_ratio.mean():.4f}",
    ]
    VALIDATION_FILE.write_text("\n".join(report_lines), encoding="utf-8")
    return checks


# ============================================================
# 12. SAVE GENERATION PARAMETERS
# ============================================================

def save_parameters():
    parameters = {
        "project": "BuildManage Ethiopian construction cost prediction",
        "random_seed": SEED,
        "number_of_projects": N_PROJECTS,
        "snapshots_per_project": N_SNAPSHOTS,
        "total_snapshot_rows": N_ROWS,
        "project_columns": 15,
        "snapshot_columns": 16,
        "number_of_towns": 22,
        "number_of_project_types": 7,
        "ethiopian_market_indices": ETHIOPIAN_MARKET_INDICES,
        "project_type_totals": EXPECTED_TYPE_TOTALS,
        "town_totals": {f"{r} | {c}": int(cnt) for (r, c), cnt in EXPECTED_TOWN_TOTALS.items()},
    }
    with open(PARAMETERS_FILE, "w", encoding="utf-8") as file:
        json.dump(parameters, file, indent=4, ensure_ascii=False)


# ============================================================
# 13. MAIN EXECUTION
# ============================================================

def main():
    warnings.filterwarnings("ignore", category=FutureWarning)
    print("Generating 10,000 Ethiopian projects (15 cols) & 80,000 EVM snapshots (16 cols)...")
    snapshots, projects = generate_dataset()
    validate_dataset(snapshots, projects)
    snapshots.to_csv(SNAPSHOT_FILE, index=False)
    projects.to_csv(PROJECT_FILE, index=False)
    save_parameters()
    print(f"Saved: {PROJECT_FILE} ({len(projects)} rows, {len(projects.columns)} cols)")
    print(f"Saved: {SNAPSHOT_FILE} ({len(snapshots)} rows, {len(snapshots.columns)} cols)")
    print(f"Saved: {VALIDATION_FILE}")


if __name__ == "__main__":
    main()
