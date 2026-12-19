import csv
import os
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path("data/eval/bills")
GT_PATH = Path("data/eval/bills_ground_truth.csv")
OUT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(42)

# 15 realistic Indian GST / discount / round-off synthetic hospital & pharmacy bills
# Fields: (hospital, gstin, date, inv, tax_mode, tax_pct, discount_amt, items[(name, hsn, qty, unit_price)])
BILLS = [
    ("Sunrise Care Hospital (Sample)", "36AAACS1234F1Z5", "2026-11-02", "INV-1001", "CGST_SGST", 12, 0, [
        ("Paracetamol 500mg Tablet", "300490", 10, 4.00),
        ("CBC Blood Test", "999312", 1, 450.00),
        ("OPD Consultation Fee", "999311", 1, 600.00),
        ("IV Normal Saline 500ml", "300490", 2, 120.00),
    ]),
    ("Greenfield Multispeciality (Sample)", "37AABCG5678H1Z2", "2026-11-05", "INV-1002", "CGST_SGST", 12, 50.00, [
        ("Amoxicillin 500mg + Clavulanic Acid 125mg Tablet", "300410", 10, 28.00),
        ("Pantoprazole 40mg Tablet", "300490", 10, 14.00),
        ("Nursing Care Charges", "999311", 1, 800.00),
        ("ECG 12 Lead", "999312", 1, 350.00),
    ]),
    ("Riverview Medical Centre (Sample)", "29AAACR9012K1Z8", "2026-11-08", "INV-1003", "CGST_SGST", 5, 1000.00, [
        ("Laparoscopic Cholecystectomy", "999311", 1, 48000.00),
        ("Operating Theater Charges", "999311", 1, 14000.00),
        ("Anesthesia Fee", "999311", 1, 9500.00),
        ("Single Room Rent", "999311", 2, 4500.00),
    ]),
    ("Metro City Hospital (Sample)", "27AADCM3456L1Z1", "2026-11-11", "INV-1004", "CGST_SGST", 12, 120.00, [
        ("Metformin 500mg Tablet", "300490", 30, 3.00),
        ("Atorvastatin 20mg Tablet", "300490", 15, 18.00),
        ("HbA1c Lab Test", "999312", 1, 650.00),
        ("Lipid Profile Panel", "999312", 1, 900.00),
    ]),
    ("Lotus Heart Institute (Sample)", "07AAACL7890N1Z4", "2026-11-14", "INV-1005", "IGST", 5, 2500.00, [
        ("Coronary Angioplasty", "999311", 1, 145000.00),
        ("Drug Eluting Stent", "902190", 1, 42000.00),
        ("ICU Bed Charges", "999311", 2, 7500.00),
        ("Troponin I Test", "999312", 1, 1200.00),
    ]),
    ("Horizon Eye Care (Sample)", "33AAACH2345P1Z7", "2026-11-16", "INV-1006", "CGST_SGST", 12, 0, [
        ("Cataract Phacoemulsification", "999311", 1, 28000.00),
        ("Monofocal IOL Lens", "902139", 1, 9500.00),
        ("Eye Drop Moxifloxacin", "300420", 1, 260.00),
        ("Pre-Op Biometry", "999312", 1, 1500.00),
    ]),
    ("Unity Ortho Clinic (Sample)", "29AAACU6789Q1Z3", "2026-11-19", "INV-1007", "CGST_SGST", 5, 5000.00, [
        ("Total Knee Replacement", "999311", 1, 185000.00),
        ("Knee Implant Prosthesis", "902110", 1, 68000.00),
        ("Physiotherapy Session", "999312", 4, 700.00),
        ("X-Ray Knee AP/Lat", "999312", 2, 550.00),
    ]),
    ("Palm Grove Hospital (Sample)", "36AAACP1122R1Z6", "2026-11-21", "INV-1008", "CGST_SGST", 12, 25.00, [
        ("Azithromycin 500mg Tablet", "300420", 5, 32.00),
        ("Cetirizine 10mg Tablet", "300490", 10, 5.00),
        ("Chest X-Ray PA View", "999312", 1, 450.00),
        ("Nebulization Session", "999311", 2, 250.00),
    ]),
    ("Deccan Diagnostics & Hospital (Sample)", "36AAACD3344S1Z9", "2026-11-24", "INV-1009", "CGST_SGST", 18, 300.00, [
        ("MRI Brain Plain", "999312", 1, 6500.00),
        ("Contrast Agent Injection", "300630", 1, 1800.00),
        ("Radiologist Reporting Fee", "999312", 1, 1000.00),
        ("Registration Fee", "999311", 1, 200.00),
    ]),
    ("Starline Mother & Child (Sample)", "37AAACS5566T1Z0", "2026-11-26", "INV-1010", "CGST_SGST", 5, 1500.00, [
        ("Cesarean Section Delivery", "999311", 1, 52000.00),
        ("Twin Sharing Room Rent", "999311", 3, 2800.00),
        ("Neonatal Checkup", "999311", 1, 1500.00),
        ("Surgical Gloves Pair", "401511", 6, 45.00),
    ]),
    ("Apex General Hospital (Sample)", "24AAACA7788U1Z2", "2026-11-28", "INV-1011", "IGST", 12, 0, [
        ("Telmisartan 40mg Tablet", "300490", 15, 11.20),
        ("Amlodipine 5mg Tablet", "300490", 15, 6.40),
        ("Renal Function Test", "999312", 1, 800.00),
        ("Serum Electrolytes", "999312", 1, 550.00),
    ]),
    ("Civic Care Medical (Sample)", "19AAACC9900V1Z5", "2026-12-01", "INV-1012", "CGST_SGST", 12, 15.00, [
        ("Diclofenac 50mg Tablet", "300490", 10, 7.25),
        ("Omeprazole 20mg Capsule", "300490", 10, 8.15),
        ("Crepe Bandage Roll", "300590", 2, 180.00),
        ("Wound Dressing Charge", "999311", 1, 350.00),
    ]),
    ("Saffron Care Clinic (Sample)", "27AAACS1357W1Z8", "2026-12-03", "INV-1013", "CGST_SGST", 5, 0, [
        ("Insulin Glargine Pen", "300431", 1, 780.50),
        ("Blood Glucose Fasting", "999312", 1, 120.00),
        ("Lancet Pack", "901890", 1, 150.00),
        ("Dietitian Consultation", "999311", 1, 500.00),
    ]),
    ("Bluebell Surgical Hospital (Sample)", "29AAACB2468X1Z1", "2026-12-05", "INV-1014", "CGST_SGST", 18, 800.00, [
        ("Appendectomy Laparoscopic", "999311", 1, 42000.00),
        ("Surgical PPE Kit", "621010", 2, 1200.00),
        ("Post-Op Antibiotic IV", "300420", 3, 650.00),
        ("Pathology Biopsy", "999312", 1, 1800.00),
    ]),
    ("Silver Oak Hospital (Sample)", "36AAACS8642Y1Z4", "2026-12-08", "INV-1015", "IGST", 12, 10.00, [
        ("Paracetamol 650mg Tablet", "300490", 15, 2.85),
        ("Ciprofloxacin 500mg Tablet", "300420", 10, 9.10),
        ("Urine Routine Test", "999312", 1, 220.00),
        ("Doctor Follow-Up Fee", "999311", 1, 400.00),
    ]),
]

ACCENTS = [(20, 60, 120), (25, 105, 85), (15, 23, 42), (160, 65, 20), (75, 45, 115)]
PAPER_TINTS = [(255, 255, 255), (252, 251, 247), (249, 251, 255)]

def load_font(size: int, bold: bool = False):
    candidates = (
        ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/calibrib.ttf", "C:/Windows/Fonts/DejaVuSans-Bold.ttf"]
        if bold
        else ["C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/calibri.ttf", "C:/Windows/Fonts/DejaVuSans.ttf"]
    )
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()

def fmt_inr(v: float) -> str:
    s = f"{v:,.2f}"
    # Basic Indian-style comma format for >= 100000
    if v >= 100000:
        whole, dec = f"{v:.2f}".split(".")
        last3 = whole[-3:]
        rest = whole[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        return ",".join(groups + [last3]) + "." + dec
    return s

def fmt_qty(v: float) -> str:
    return f"{int(v)}" if float(v).is_integer() else f"{v:.2f}"

def render_bill(idx: int, spec: tuple):
    hospital, gstin, date, inv, tax_mode, tax_pct, discount_amt, items = spec
    w, h = 1180, 960
    bg = PAPER_TINTS[idx % len(PAPER_TINTS)]
    img = Image.new("RGB", (w, h), bg)
    draw = ImageDraw.Draw(img)
    accent = ACCENTS[idx % len(ACCENTS)]

    f_title = load_font(32, bold=True)
    f_sub = load_font(18, bold=False)
    f_head = load_font(18, bold=True)
    f_row = load_font(18, bold=False)
    f_sum = load_font(19, bold=False)
    f_total = load_font(23, bold=True)

    # Header band with TAX INVOICE & GSTIN
    draw.rectangle([0, 0, w, 138], fill=accent)
    draw.text((48, 22), hospital, fill=(255, 255, 255), font=f_title)
    draw.text((w - 240, 28), "TAX INVOICE", fill=(255, 235, 200), font=f_head)
    draw.text((48, 68), f"GSTIN: {gstin}    Invoice: {inv}    Date: {date}", fill=(235, 240, 250), font=f_sub)
    draw.text((48, 98), "Patient: Sample Patient    Billing Mode: GST Exclusive Invoice", fill=(215, 225, 240), font=f_sub)

    # Table header with HSN/SAC column
    y = 172
    draw.rectangle([48, y, w - 48, y + 46], fill=(238, 242, 248))
    draw.text((62, y + 12), "Item Description", fill=(15, 23, 42), font=f_head)
    draw.text((575, y + 12), "HSN/SAC", fill=(15, 23, 42), font=f_head)
    draw.text((695, y + 12), "Qty", fill=(15, 23, 42), font=f_head)
    draw.text((790, y + 12), "Rate (Rs.)", fill=(15, 23, 42), font=f_head)
    draw.text((965, y + 12), "Amount (Rs.)", fill=(15, 23, 42), font=f_head)

    y += 58
    subtotal = 0.0
    for name, hsn, qty, unit_price in items:
        amt = round(qty * unit_price, 2)
        subtotal += amt
        draw.text((62, y + 10), name, fill=(30, 41, 59), font=f_row)
        draw.text((575, y + 10), hsn, fill=(100, 116, 139), font=f_row)
        draw.text((702, y + 10), fmt_qty(qty), fill=(30, 41, 59), font=f_row)
        draw.text((795, y + 10), fmt_inr(unit_price), fill=(30, 41, 59), font=f_row)
        draw.text((968, y + 10), fmt_inr(amt), fill=(15, 23, 42), font=f_row)
        y += 54
        draw.line([48, y, w - 48, y], fill=(226, 232, 240), width=1)

    subtotal = round(subtotal, 2)
    taxable = round(max(0, subtotal - discount_amt), 2)
    gst_total = round(taxable * (tax_pct / 100.0), 2)
    raw_total = round(taxable + gst_total, 2)
    grand_total = float(round(raw_total))
    round_off = round(grand_total - raw_total, 2)

    # Tax & summary block
    y += 28
    bx = 640
    draw.rectangle([bx, y, w - 48, y + 232], fill=(248, 250, 252), outline=(203, 213, 225), width=1)
    sy = y + 14

    def sum_row(label: str, val: str, bold: bool = False):
        nonlocal sy
        font = f_total if bold else f_sum
        color = accent if bold else (30, 41, 59)
        draw.text((bx + 20, sy), label, fill=color, font=font)
        draw.text((w - 220, sy), f"Rs. {val}", fill=color, font=font)
        sy += 34 if not bold else 40

    sum_row("Subtotal:", fmt_inr(subtotal))
    if discount_amt > 0:
        sum_row("Discount:", f"-{fmt_inr(discount_amt)}")
    if tax_mode == "CGST_SGST":
        half = round(gst_total / 2.0, 2)
        half_pct = tax_pct / 2
        sum_row(f"CGST ({half_pct:g}%):", fmt_inr(half))
        sum_row(f"SGST ({half_pct:g}%):", fmt_inr(round(gst_total - half, 2)))
    else:
        sum_row(f"IGST ({tax_pct:g}%):", fmt_inr(gst_total))
    sum_row("Round Off:", f"{round_off:+.2f}")
    draw.line([bx + 16, sy - 4, w - 64, sy - 4], fill=accent, width=2)
    sy += 6
    sum_row("Grand Total:", fmt_inr(grand_total), bold=True)

    # Footer watermark
    draw.text((48, h - 52), "SYNTHETIC SAMPLE GST TAX INVOICE FOR EVALUATION ONLY — NOT A REAL PATIENT DOCUMENT", fill=(148, 163, 184), font=load_font(15, bold=False))

    # Add realistic mild rotation on every 3rd bill to simulate scanned photos
    if idx % 3 == 2:
        angle = 1.2 if idx % 2 == 0 else -1.1
        img = img.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=bg)

    filename = f"bill_{idx + 1:02d}.png"
    img.save(OUT_DIR / filename)
    return filename, subtotal, gst_total, discount_amt, round_off, grand_total

with open(GT_PATH, "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerow(["bill_file", "item_name", "quantity", "amount"])
    for idx, spec in enumerate(BILLS):
        fname, subtotal, gst_total, disc, ro, grand = render_bill(idx, spec)
        for name, _hsn, qty, unit_price in spec[7]:
            amt = round(qty * unit_price, 2)
            writer.writerow([fname, name, qty, amt])
        print(f"  {fname}: subtotal={subtotal:.2f} disc={disc:.2f} gst={gst_total:.2f} round={ro:+.2f} total={grand:.2f}")

print(f"\nGenerated {len(BILLS)} realistic GST sample bills in {OUT_DIR}")
