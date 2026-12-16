import type { ProductSpec } from "./spec";

/**
 * Original starter products written for OceanX Digital, built through the
 * same generators and QA as AI Factory output. The seed script creates them
 * as "Awaiting Review": the CEO still reviews, prices and publishes them.
 * Prices are suggestions only; MVR and USD are set independently.
 */

const STANDARD_LICENSE =
  "Single business license. Use and customise these files for your own business. Reselling, sharing or redistributing the files is not permitted.";

export const guesthouseTracker: ProductSpec = {
  product: {
    name: "Guesthouse Booking & Revenue Tracker",
    short_description:
      "Track bookings, nights, guests and revenue for your Maldivian guesthouse in one spreadsheet, with automatic totals and an occupancy dashboard.",
    description: `## Run your guesthouse from one simple workbook

Built for small guesthouses and island stays, this tracker replaces scattered notebooks and chat messages with one organised booking log.

### What it does
- **Booking log** with check-in and check-out dates, room, guest count, booking source and payment status
- **Automatic nights and revenue** — enter the nightly rate and the tracker calculates nights, room revenue, extra charges and balance due
- **Expenses sheet** for supplies, utilities, transfers and staff costs
- **Dashboard** with total bookings, nights sold, revenue, expenses, profit and outstanding balances

### Who it is for
Guesthouse owners and managers, homestays and small resorts who want clear numbers without expensive software.

### Why it helps
You see at a glance which bookings are unpaid, which channels bring guests, and whether the month is profitable. Everything is editable, and every formula is visible, so you stay in control.

### Included
- Excel workbook (works in Excel, Google Sheets and Numbers)
- PDF quick-start guide
- README with setup steps`,
    category_slug: "guesthouse-tourism",
    tags: ["guesthouse", "booking tracker", "maldives", "tourism", "revenue", "excel"],
    target_customer: "Owners and managers of guesthouses and small island accommodation in the Maldives.",
    use_cases: ["Logging bookings from all channels", "Tracking unpaid balances", "Monthly profit review"],
    suggested_price_mvr: 299,
    suggested_price_usd: 19,
    pricing_rationale: "Positioned as an affordable alternative to monthly booking software; one-time purchase.",
    seo_title: "Guesthouse Booking & Revenue Tracker (Excel)",
    seo_description: "Excel tracker for Maldivian guesthouses: bookings, nights, revenue, expenses and an automatic profit dashboard.",
    instructions: `1. Open the workbook and read the **How to Use** sheet.
2. Delete the example rows in **Bookings** and **Expenses** (keep the formula columns).
3. For each booking, enter the dates, room, guests, source, nightly rate, extras and amount paid.
4. Nights, revenue and balance calculate automatically.
5. Record every expense in **Expenses** with a category.
6. Check the **Dashboard** for totals, profit and outstanding balances.`,
    license_info: STANDARD_LICENSE,
  },
  research_notes:
    "Small guesthouses commonly track bookings in notebooks or chat apps, making unpaid balances and monthly profit hard to see. Demand is an assumption to validate with sales.",
  workbooks: [
    {
      file_name: "Guesthouse-Booking-Revenue-Tracker",
      title: "Guesthouse Booking & Revenue Tracker",
      description: "Log bookings and expenses; nights, revenue, balances and profit calculate automatically.",
      sheets: [
        {
          name: "Bookings",
          purpose: "One row per booking. Grey columns calculate automatically.",
          columns: [
            { header: "Guest Name", type: "text", width: 22, formula: null, format: null, options: null },
            { header: "Room", type: "dropdown", width: 12, formula: null, format: null, options: ["Room 1", "Room 2", "Room 3", "Room 4", "Room 5", "Room 6"] },
            { header: "Check-in", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Check-out", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Guests", type: "number", width: 9, formula: null, format: null, options: null },
            { header: "Source", type: "dropdown", width: 14, formula: null, format: null, options: ["Direct", "Booking site", "Travel agent", "Walk-in", "Repeat guest"] },
            { header: "Nightly Rate", type: "currency", width: 13, formula: null, format: null, options: null },
            { header: "Extras", type: "currency", width: 11, formula: null, format: null, options: null },
            { header: "Paid", type: "currency", width: 11, formula: null, format: null, options: null },
            { header: "Nights", type: "formula", width: 9, formula: "=IF(AND(ISNUMBER({Check-in}),ISNUMBER({Check-out})),MAX({Check-out}-{Check-in},0),0)", format: "number", options: null },
            { header: "Room Revenue", type: "formula", width: 14, formula: "=IFERROR({Nights}*{Nightly Rate},0)", format: "currency", options: null },
            { header: "Total Due", type: "formula", width: 13, formula: "=IFERROR({Room Revenue}+{Extras},0)", format: "currency", options: null },
            { header: "Balance", type: "formula", width: 12, formula: "=IFERROR({Total Due}-{Paid},0)", format: "currency", options: null },
            { header: "Status", type: "formula", width: 11, formula: '=IF({Total Due}=0,"",IF({Balance}<=0,"Paid","Unpaid"))', format: "text", options: null },
          ],
          sample_rows: [
            ["A. Hassan", "Room 1", "2026-01-03", "2026-01-07", "2", "Direct", "850", "300", "3700"],
            ["M. Rossi", "Room 2", "2026-01-05", "2026-01-10", "2", "Booking site", "950", "0", "2000"],
            ["S. Kim", "Room 3", "2026-01-08", "2026-01-11", "1", "Travel agent", "750", "450", "2700"],
            ["J. Müller", "Room 1", "2026-01-12", "2026-01-19", "3", "Booking site", "900", "600", "6900"],
            ["F. Ali", "Room 4", "2026-01-15", "2026-01-17", "2", "Repeat guest", "800", "0", "1600"],
          ],
          empty_rows: 150,
          total_columns: ["Guests", "Extras", "Paid", "Nights", "Room Revenue", "Total Due", "Balance"],
        },
        {
          name: "Expenses",
          purpose: "Record every guesthouse cost to see true profit.",
          columns: [
            { header: "Date", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Description", type: "text", width: 30, formula: null, format: null, options: null },
            { header: "Category", type: "dropdown", width: 16, formula: null, format: null, options: ["Supplies", "Utilities", "Staff", "Transfers", "Food", "Maintenance", "Marketing", "Other"] },
            { header: "Amount", type: "currency", width: 13, formula: null, format: null, options: null },
          ],
          sample_rows: [
            ["2026-01-02", "Linen and towels", "Supplies", "1800"],
            ["2026-01-05", "Electricity bill", "Utilities", "2400"],
            ["2026-01-10", "Speedboat transfer", "Transfers", "900"],
            ["2026-01-15", "Breakfast groceries", "Food", "1350"],
          ],
          empty_rows: 120,
          total_columns: ["Amount"],
        },
      ],
      summary: {
        title: "Guesthouse Dashboard",
        items: [
          { label: "Bookings", formula: "=COUNTA({Bookings::Guest Name})", format: "number" },
          { label: "Nights sold", formula: "=SUM({Bookings::Nights})", format: "number" },
          { label: "Guests hosted", formula: "=SUM({Bookings::Guests})", format: "number" },
          { label: "Total revenue", formula: "=SUM({Bookings::Total Due})", format: "currency" },
          { label: "Payments received", formula: "=SUM({Bookings::Paid})", format: "currency" },
          { label: "Outstanding balances", formula: "=SUMIF({Bookings::Balance},\">0\")", format: "currency" },
          { label: "Unpaid bookings", formula: "=COUNTIF({Bookings::Status},\"Unpaid\")", format: "number" },
          { label: "Total expenses", formula: "=SUM({Expenses::Amount})", format: "currency" },
          { label: "Profit (revenue − expenses)", formula: "=SUM({Bookings::Total Due})-SUM({Expenses::Amount})", format: "currency" },
          { label: "Average nightly rate", formula: "=IFERROR(SUM({Bookings::Room Revenue})/SUM({Bookings::Nights}),0)", format: "currency" },
          { label: "Bookings from booking sites", formula: "=COUNTIF({Bookings::Source},\"Booking site\")", format: "number" },
        ],
      },
    },
  ],
  documents: [
    {
      file_name: "Quick-Start-Guide",
      title: "Guesthouse Tracker Quick-Start Guide",
      subtitle: "Set up your booking log in 10 minutes",
      format: "pdf",
      sections: [
        {
          heading: "Getting started",
          paragraphs: [
            "This guide walks you through setting up the Guesthouse Booking & Revenue Tracker. The workbook opens in Microsoft Excel, Google Sheets (upload it to Google Drive) and Apple Numbers.",
            "The workbook contains example bookings so you can see how it works. Replace them with your own data when you are ready.",
          ],
          bullets: ["Open the How to Use sheet first", "Keep the grey formula columns — they calculate for you", "Save a backup copy before you start"],
          table: null,
        },
        {
          heading: "Recording bookings",
          paragraphs: [
            "Add one row per booking. Enter the guest name, room, check-in and check-out dates, number of guests, booking source, nightly rate, any extras (transfers, excursions, meals) and the amount paid so far.",
            "Nights, room revenue, total due, balance and status calculate automatically. A booking shows Unpaid until the amount paid covers the total due.",
          ],
          bullets: ["Use the Room and Source dropdowns for consistent reports", "Enter dates as dates, not text", "Update Paid whenever you receive a payment"],
          table: {
            headers: ["Column", "What to enter"],
            rows: [
              ["Nightly Rate", "Your price per night for that booking"],
              ["Extras", "Transfers, meals, excursions or other charges"],
              ["Paid", "Total received so far (deposit plus later payments)"],
            ],
          },
        },
        {
          heading: "Tracking expenses and profit",
          paragraphs: [
            "Record every cost in the Expenses sheet with a category. The Dashboard subtracts expenses from revenue to show your profit, and lists outstanding balances so you can follow up with guests.",
          ],
          bullets: ["Review the Dashboard weekly", "Follow up on unpaid bookings before check-out", "Compare booking sources to see which channels work best"],
          table: null,
        },
      ],
    },
  ],
  readme: `GUESTHOUSE BOOKING & REVENUE TRACKER
OceanX Digital

Thank you for your purchase.

WHAT'S INSIDE
- Spreadsheets/Guesthouse-Booking-Revenue-Tracker.xlsx — the tracker workbook
- Documents/Quick-Start-Guide.pdf — setup guide
- LICENSE.txt — license terms

HOW TO START
1. Open the .xlsx file in Excel, Google Sheets or Numbers.
2. Read the "How to Use" sheet.
3. Replace the example rows with your own bookings and expenses.
4. Check the Dashboard for totals, balances and profit.

TIPS
- Formula columns are shaded; do not type over them.
- Amounts are in your own currency; the workbook does not convert currencies.

SUPPORT
Open a support ticket from your OceanX account dashboard.
`,
  cover: { headline: "Guesthouse Booking Tracker", subline: "Bookings, revenue and profit in one workbook", palette: "ocean" },
};

export const invoiceExpenseTracker: ProductSpec = {
  product: {
    name: "Small Business Invoice & Expense Tracker",
    short_description:
      "Track invoices, payments and expenses for a small Maldivian business, with automatic GST lines, overdue alerts and a monthly profit summary.",
    description: `## Know who owes you and where your money goes

A practical workbook for shops, freelancers and service businesses that want to stay on top of invoices and costs.

### Features
- **Invoice register** with client, issue date, due date, amount, GST and payments
- **Automatic tax and totals** — enter the amount and GST rate; tax, total and balance calculate for you
- **Overdue detection** — invoices past their due date with a balance are flagged
- **Expense log** with categories
- **Summary dashboard** with invoiced, received, outstanding, overdue, expenses and profit

### Built for
Small businesses, freelancers and startups that need clear books without accounting software. Enter your own tax rate — the workbook makes no assumptions about which rate applies to your business.

### Included
- Excel workbook with live formulas
- Editable Word invoice template
- README`,
    category_slug: "finance-budgeting",
    tags: ["invoice", "expenses", "small business", "gst", "maldives", "excel"],
    target_customer: "Small business owners and freelancers in the Maldives.",
    use_cases: ["Tracking unpaid invoices", "Recording business expenses", "Monthly profit check"],
    suggested_price_mvr: 249,
    suggested_price_usd: 16,
    pricing_rationale: "Entry price for a core business tool; bundles well with other business templates.",
    seo_title: "Small Business Invoice & Expense Tracker",
    seo_description: "Excel invoice register and expense log with GST lines, overdue alerts and a profit dashboard, plus a Word invoice template.",
    instructions: `1. Open the workbook and read **How to Use**.
2. Remove the example rows (keep formula columns).
3. Add each invoice with client, dates, amount and your GST rate (enter 0 if you are not registered).
4. Update **Paid** when you receive payments; overdue invoices are flagged automatically.
5. Log expenses in **Expenses**.
6. Review the **Dashboard** each month.
7. Use the Word template to create invoices for clients.`,
    license_info: STANDARD_LICENSE,
  },
  research_notes: "Many small businesses manage invoices in chat threads and spreadsheets without formulas. Demand is an assumption to validate.",
  workbooks: [
    {
      file_name: "Invoice-Expense-Tracker",
      title: "Invoice & Expense Tracker",
      description: "Invoice register, expense log and profit dashboard.",
      sheets: [
        {
          name: "Invoices",
          purpose: "One row per invoice. Tax, total, balance and status calculate automatically.",
          columns: [
            { header: "Invoice No", type: "text", width: 13, formula: null, format: null, options: null },
            { header: "Client", type: "text", width: 24, formula: null, format: null, options: null },
            { header: "Issue Date", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Due Date", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Amount", type: "currency", width: 13, formula: null, format: null, options: null },
            { header: "GST Rate", type: "percent", width: 10, formula: null, format: null, options: null },
            { header: "Paid", type: "currency", width: 12, formula: null, format: null, options: null },
            { header: "GST", type: "formula", width: 11, formula: "=ROUND({Amount}*{GST Rate},2)", format: "currency", options: null },
            { header: "Total", type: "formula", width: 13, formula: "={Amount}+{GST}", format: "currency", options: null },
            { header: "Balance", type: "formula", width: 12, formula: "={Total}-{Paid}", format: "currency", options: null },
            { header: "Status", type: "formula", width: 11, formula: '=IF({Total}=0,"",IF({Balance}<=0,"Paid",IF(AND(ISNUMBER({Due Date}),{Due Date}<TODAY()),"Overdue","Open")))', format: "text", options: null },
          ],
          sample_rows: [
            ["INV-001", "Blue Lagoon Café", "2026-01-04", "2026-01-18", "4500", "8%", "4860"],
            ["INV-002", "Reef Dive Centre", "2026-01-09", "2026-01-23", "7200", "8%", "3000"],
            ["INV-003", "Island Pharmacy", "2026-01-15", "2026-01-29", "2100", "0%", "0"],
            ["INV-004", "Coral Travels", "2026-01-20", "2026-02-03", "9800", "8%", "10584"],
          ],
          empty_rows: 150,
          total_columns: ["Amount", "GST", "Total", "Paid", "Balance"],
        },
        {
          name: "Expenses",
          purpose: "Business costs by category.",
          columns: [
            { header: "Date", type: "date", width: 13, formula: null, format: null, options: null },
            { header: "Supplier", type: "text", width: 22, formula: null, format: null, options: null },
            { header: "Category", type: "dropdown", width: 16, formula: null, format: null, options: ["Rent", "Stock", "Salaries", "Utilities", "Transport", "Marketing", "Software", "Other"] },
            { header: "Amount", type: "currency", width: 13, formula: null, format: null, options: null },
          ],
          sample_rows: [
            ["2026-01-01", "Landlord", "Rent", "6000"],
            ["2026-01-06", "Wholesale supplier", "Stock", "3200"],
            ["2026-01-12", "Utility company", "Utilities", "1450"],
          ],
          empty_rows: 150,
          total_columns: ["Amount"],
        },
      ],
      summary: {
        title: "Business Summary",
        items: [
          { label: "Invoices issued", formula: "=COUNTA({Invoices::Invoice No})", format: "number" },
          { label: "Total invoiced (incl. GST)", formula: "=SUM({Invoices::Total})", format: "currency" },
          { label: "GST collected", formula: "=SUM({Invoices::GST})", format: "currency" },
          { label: "Payments received", formula: "=SUM({Invoices::Paid})", format: "currency" },
          { label: "Outstanding", formula: "=SUMIF({Invoices::Balance},\">0\")", format: "currency" },
          { label: "Overdue invoices", formula: "=COUNTIF({Invoices::Status},\"Overdue\")", format: "number" },
          { label: "Total expenses", formula: "=SUM({Expenses::Amount})", format: "currency" },
          { label: "Profit (excl. GST)", formula: "=SUM({Invoices::Amount})-SUM({Expenses::Amount})", format: "currency" },
        ],
      },
    },
  ],
  documents: [
    {
      file_name: "Invoice-Template",
      title: "INVOICE",
      subtitle: "Your Business Name · Address · Phone · Email",
      format: "docx",
      sections: [
        {
          heading: "Bill to",
          paragraphs: ["Client name", "Client address", "Invoice number: INV-000   ·   Date: DD/MM/YYYY   ·   Due: DD/MM/YYYY"],
          bullets: [],
          table: {
            headers: ["Description", "Qty", "Unit price", "Amount"],
            rows: [
              ["Service or product", "1", "0.00", "0.00"],
              ["", "", "", ""],
              ["", "", "Subtotal", "0.00"],
              ["", "", "GST", "0.00"],
              ["", "", "Total", "0.00"],
            ],
          },
        },
        {
          heading: "Payment details",
          paragraphs: ["Add your bank name, account name and account number here before sending.", "Thank you for your business."],
          bullets: [],
          table: null,
        },
      ],
    },
  ],
  readme: `SMALL BUSINESS INVOICE & EXPENSE TRACKER
OceanX Digital

WHAT'S INSIDE
- Spreadsheets/Invoice-Expense-Tracker.xlsx — invoice register, expenses and dashboard
- Documents/Invoice-Template.docx — editable invoice for clients
- LICENSE.txt

HOW TO START
1. Open the workbook and read "How to Use".
2. Replace example rows with your own invoices and expenses.
3. Enter your own GST rate per invoice (0% if not registered). Check current rates with the tax authority.
4. Edit the Word template with your business details and bank information.

NOTE
This workbook helps you organise records. It is not tax or accounting advice.

SUPPORT
Open a support ticket from your OceanX account dashboard.
`,
  cover: { headline: "Invoice & Expense Tracker", subline: "Invoices, GST, payments and profit", palette: "forest" },
};

export const menuCostingCalculator: ProductSpec = {
  product: {
    name: "Restaurant Menu Costing Calculator",
    short_description:
      "Calculate the true cost of every dish, food-cost percentage and suggested selling price, so your café or restaurant menu stays profitable.",
    description: `## Price every dish with confidence

Rising ingredient prices quietly eat into restaurant margins. This calculator shows exactly what each dish costs to make and what you should charge.

### Features
- **Ingredient price list** with purchase unit cost and usable yield
- **Recipe costing** — enter quantities per dish; cost per portion calculates automatically
- **Food-cost percentage** for each dish against your current menu price
- **Suggested price** based on your target food-cost percentage
- **Menu overview** showing average food cost and dishes that need repricing

### Who it is for
Cafés, restaurants, takeaways and home food businesses.

### Included
- Excel workbook with live formulas
- PDF costing guide
- README`,
    category_slug: "restaurant-management",
    tags: ["restaurant", "menu costing", "food cost", "cafe", "pricing", "excel"],
    target_customer: "Café and restaurant owners, chefs and home food businesses.",
    use_cases: ["Pricing a new dish", "Reviewing menu profitability after price increases", "Training kitchen staff on portion cost"],
    suggested_price_mvr: 279,
    suggested_price_usd: 18,
    pricing_rationale: "Solves a direct profit problem; priced below the cost of one mispriced dish over a month.",
    seo_title: "Restaurant Menu Costing Calculator (Excel)",
    seo_description: "Excel menu costing tool: dish cost, food-cost percentage and suggested prices for cafés and restaurants.",
    instructions: `1. Read **How to Use**.
2. In **Ingredients**, list each ingredient with the pack price, pack size and yield %.
3. In **Dishes**, enter each dish with its menu price, ingredient cost per portion and your target food cost %.
4. Food cost % and the suggested price calculate automatically.
5. Use the **Dashboard** to find dishes above target and reprice them.`,
    license_info: STANDARD_LICENSE,
  },
  research_notes: "Small food businesses often price by intuition. Costing tools are a known need; local demand is unvalidated.",
  workbooks: [
    {
      file_name: "Menu-Costing-Calculator",
      title: "Menu Costing Calculator",
      description: "Ingredient costs, dish costing, food-cost percentages and suggested prices.",
      sheets: [
        {
          name: "Ingredients",
          purpose: "Purchase prices and usable cost per unit for each ingredient.",
          columns: [
            { header: "Ingredient", type: "text", width: 22, formula: null, format: null, options: null },
            { header: "Unit", type: "dropdown", width: 9, formula: null, format: null, options: ["kg", "g", "L", "ml", "each"] },
            { header: "Pack Price", type: "currency", width: 12, formula: null, format: null, options: null },
            { header: "Pack Size", type: "number", width: 11, formula: null, format: null, options: null },
            { header: "Yield", type: "percent", width: 9, formula: null, format: null, options: null },
            { header: "Cost per Unit", type: "formula", width: 14, formula: "=IFERROR({Pack Price}/({Pack Size}*{Yield}),0)", format: "currency", options: null },
          ],
          sample_rows: [
            ["Tuna loin", "kg", "180", "1", "85%"],
            ["Rice", "kg", "28", "5", "100%"],
            ["Coconut milk", "L", "32", "1", "100%"],
            ["Onion", "kg", "22", "1", "90%"],
            ["Eggs", "each", "54", "30", "100%"],
          ],
          empty_rows: 120,
          total_columns: [],
        },
        {
          name: "Dishes",
          purpose: "Menu price versus cost for each dish.",
          columns: [
            { header: "Dish", type: "text", width: 24, formula: null, format: null, options: null },
            { header: "Category", type: "dropdown", width: 13, formula: null, format: null, options: ["Breakfast", "Starter", "Main", "Dessert", "Drink", "Side"] },
            { header: "Menu Price", type: "currency", width: 12, formula: null, format: null, options: null },
            { header: "Ingredient Cost", type: "currency", width: 14, formula: null, format: null, options: null },
            { header: "Packaging", type: "currency", width: 11, formula: null, format: null, options: null },
            { header: "Target Food Cost", type: "percent", width: 15, formula: null, format: null, options: null },
            { header: "Total Cost", type: "formula", width: 12, formula: "={Ingredient Cost}+{Packaging}", format: "currency", options: null },
            { header: "Food Cost %", type: "formula", width: 12, formula: "=IFERROR({Total Cost}/{Menu Price},0)", format: "percent", options: null },
            { header: "Gross Profit", type: "formula", width: 13, formula: "={Menu Price}-{Total Cost}", format: "currency", options: null },
            { header: "Suggested Price", type: "formula", width: 15, formula: "=IFERROR(ROUNDUP({Total Cost}/{Target Food Cost},0),0)", format: "currency", options: null },
            { header: "Action", type: "formula", width: 13, formula: '=IF({Menu Price}=0,"",IF({Food Cost %}>{Target Food Cost},"Reprice","OK"))', format: "text", options: null },
          ],
          sample_rows: [
            ["Mas huni breakfast", "Breakfast", "85", "24", "0", "30%"],
            ["Tuna curry with rice", "Main", "120", "46", "0", "32%"],
            ["Grilled reef fish", "Main", "195", "72", "0", "35%"],
            ["Iced coffee", "Drink", "55", "12", "3", "25%"],
            ["Coconut pudding", "Dessert", "60", "21", "0", "30%"],
          ],
          empty_rows: 100,
          total_columns: [],
        },
      ],
      summary: {
        title: "Menu Overview",
        items: [
          { label: "Dishes on menu", formula: "=COUNTA({Dishes::Dish})", format: "number" },
          { label: "Average food cost %", formula: "=IFERROR(AVERAGEIF({Dishes::Menu Price},\">0\",{Dishes::Food Cost %}),0)", format: "percent" },
          { label: "Dishes to reprice", formula: "=COUNTIF({Dishes::Action},\"Reprice\")", format: "number" },
          { label: "Highest dish cost", formula: "=MAX({Dishes::Total Cost})", format: "currency" },
          { label: "Average gross profit per dish", formula: "=IFERROR(AVERAGEIF({Dishes::Menu Price},\">0\",{Dishes::Gross Profit}),0)", format: "currency" },
          { label: "Ingredients listed", formula: "=COUNTA({Ingredients::Ingredient})", format: "number" },
        ],
      },
    },
  ],
  documents: [
    {
      file_name: "Menu-Costing-Guide",
      title: "Menu Costing Guide",
      subtitle: "How to cost dishes and set profitable prices",
      format: "pdf",
      sections: [
        {
          heading: "Why food cost matters",
          paragraphs: [
            "Food cost percentage is the share of a dish's selling price spent on ingredients and packaging. Many cafés aim for roughly 25–35%, but the right target depends on your rent, staff costs and positioning.",
            "When ingredient prices rise and menu prices stay the same, margins shrink without anyone noticing. Costing every dish makes the problem visible.",
          ],
          bullets: ["Cost every dish at least once a quarter", "Re-check after supplier price changes", "Set a target that fits your own overheads"],
          table: null,
        },
        {
          heading: "Using the calculator",
          paragraphs: [
            "List ingredients with pack price, pack size and yield. Yield accounts for trimming and waste: a tuna loin at 85% yield means 15% is lost during preparation.",
            "Work out the ingredient cost per portion from the Ingredients sheet and enter it for each dish. The workbook compares your menu price with your target food cost and suggests a price.",
          ],
          bullets: ["Weigh portions to get accurate quantities", "Include packaging for takeaway items", "Round suggested prices to suit your menu"],
          table: {
            headers: ["Result", "Meaning"],
            rows: [
              ["OK", "Food cost is at or below your target"],
              ["Reprice", "Food cost is above target — raise the price or reduce cost"],
            ],
          },
        },
      ],
    },
  ],
  readme: `RESTAURANT MENU COSTING CALCULATOR
OceanX Digital

WHAT'S INSIDE
- Spreadsheets/Menu-Costing-Calculator.xlsx — ingredients, dishes and menu overview
- Documents/Menu-Costing-Guide.pdf — how to cost dishes
- LICENSE.txt

HOW TO START
1. Open the workbook and read "How to Use".
2. Enter your ingredients with pack prices, sizes and yields.
3. Enter dishes with menu price, ingredient cost per portion and target food cost.
4. Review the Action column and the Menu Overview.

SUPPORT
Open a support ticket from your OceanX account dashboard.
`,
  cover: { headline: "Menu Costing Calculator", subline: "Dish costs, food-cost % and smart pricing", palette: "sunset" },
};

export const STARTER_SPECS = [guesthouseTracker, invoiceExpenseTracker, menuCostingCalculator];
