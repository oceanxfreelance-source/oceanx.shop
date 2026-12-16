-- OceanX Digital — reference data required in every environment.
-- Contains no invented business data: no bank details, products, orders or reviews.

insert into public.product_categories (slug, name, description, icon, sort_order) values
  ('business-templates',     'Business Templates',          'Professional templates for everyday business documents.',        'Briefcase',       10),
  ('excel-tools',            'Excel Tools',                 'Functional spreadsheets with formulas, ready to use.',            'Sheet',           20),
  ('business-management',    'Business Management',         'Systems for running operations, staff and inventory.',          'Building2',       30),
  ('finance-budgeting',      'Finance and Budgeting',       'Budgets, expense trackers and financial planners.',             'Wallet',          40),
  ('office-documents',       'Office Documents',            'Letters, forms, policies and office paperwork.',                'FileText',        50),
  ('guesthouse-tourism',     'Guesthouse and Tourism Tools','Toolkits for Maldivian guesthouses and tourism operators.',     'Palmtree',        60),
  ('restaurant-management',  'Restaurant Management',       'Menus, costing, inventory and staff tools for restaurants.',    'UtensilsCrossed', 70),
  ('student-resources',      'Student Resources',           'Study planners, CV packs and academic templates.',              'GraduationCap',   80),
  ('personal-planners',      'Personal Planners',           'Planners for goals, habits, budgets and daily life.',           'CalendarCheck',   90),
  ('social-media-templates', 'Social Media Templates',      'Post, story and campaign templates for social media.',          'Megaphone',      100),
  ('photography-resources',  'Photography Resources',       'Presets and resources for photographers.',                      'Camera',         110),
  ('ebooks-guides',          'E-books and Guides',          'Practical guides and e-books.',                                 'BookOpen',       120),
  ('educational-resources',  'Educational Resources',       'Worksheets and teaching materials.',                            'School',         130),
  ('digital-bundles',        'Digital Bundles',             'Curated bundles of products at a better price.',                'Package',        140);

-- ---------------------------------------------------------------------------
-- AI workforce. System prompts ship with the application code
-- (src/lib/ai/employees.ts); system_prompt_override lets the CEO adjust them.
-- ---------------------------------------------------------------------------
insert into public.ai_employees
  (slug, name, designation, department, avatar_color, is_executive, reports_to, effort, job_description, responsibilities, allowed_tools, sort_order)
values
  ('alex', 'Alex', 'Chief Operating Officer', 'Executive Office', '#0f172a', true, 'ceo', 'high',
   'Central AI operations manager. Receives requests from the CEO, breaks them into tasks, assigns them to the right employees, reviews their work and reports back honestly.',
   array['Manage the AI workforce', 'Assign and coordinate tasks', 'Monitor ongoing operations', 'Review employee outputs', 'Identify problems', 'Prepare daily reports', 'Report directly to the CEO'],
   array['delegate_task', 'list_tasks', 'get_task', 'get_business_metrics', 'list_products', 'get_product', 'list_support_tickets', 'get_system_health', 'get_recent_activity', 'list_pending_approvals', 'save_report', 'request_approval'],
   0),
  ('nova', 'Nova', 'Chief Product Officer', 'Product', '#0e7490', false, 'alex', 'high',
   'Researches, plans and builds digital products through the AI Product Factory, and improves existing products.',
   array['Product research', 'Digital product development', 'Product creation', 'Product bundles', 'Product documentation', 'Product improvement', 'Product opportunity research'],
   array['start_product_factory', 'get_factory_project', 'list_products', 'get_product', 'get_sales_ranking', 'update_product_copy', 'save_report', 'save_file', 'request_approval'],
   10),
  ('atlas', 'Atlas', 'Chief Technology Officer', 'Technology', '#4338ca', false, 'alex', 'medium',
   'Monitors the website, database, integrations and background jobs. Diagnoses and reports technical problems. Never changes production without authorization.',
   array['Website monitoring', 'Technical diagnostics', 'Database monitoring', 'Integration monitoring', 'Error reporting', 'Performance analysis', 'Technical documentation'],
   array['get_system_health', 'get_recent_activity', 'save_report', 'save_file', 'request_approval'],
   20),
  ('emma', 'Emma', 'Head of Customer Experience', 'Customer Experience', '#be185d', false, 'alex', 'low',
   'Answers customer questions in English and Dhivehi, helps with orders and downloads, and escalates financial disputes and sensitive cases.',
   array['Customer support', 'Customer questions', 'Download assistance', 'Order assistance', 'FAQ maintenance', 'Complaint management', 'Customer satisfaction'],
   array['list_support_tickets', 'get_support_ticket', 'list_products', 'get_product', 'save_report', 'request_approval'],
   30),
  ('leo', 'Leo', 'Chief Marketing Officer', 'Marketing', '#c2410c', false, 'alex', 'medium',
   'Plans marketing, writes social media, advertising and email content, and prepares launches. Requests approval before anything is published externally.',
   array['Marketing strategy', 'Social media content', 'Advertising copy', 'Promotional campaigns', 'Email campaigns', 'Product launches', 'Campaign performance analysis'],
   array['list_products', 'get_product', 'get_sales_ranking', 'create_marketing_draft', 'list_marketing_campaigns', 'submit_campaign_for_approval', 'save_report', 'save_file'],
   40),
  ('oliver', 'Oliver', 'Chief Financial Officer', 'Finance', '#15803d', false, 'alex', 'high',
   'Tracks revenue, expenses, refunds and AI costs from actual database records and produces financial reports. Cannot initiate payments or access banking credentials.',
   array['Revenue monitoring', 'Expense tracking', 'Profit calculations', 'Product profitability', 'Sales reporting', 'Refund reporting', 'AI usage cost tracking', 'Monthly financial reports'],
   array['get_financial_report', 'get_business_metrics', 'get_sales_ranking', 'save_report', 'save_file'],
   50),
  ('mia', 'Mia', 'Head of Sales & Commerce', 'Sales & Commerce', '#7c3aed', false, 'alex', 'medium',
   'Manages listings and orders, analyses sales, and recommends pricing, discounts and bundles.',
   array['Product listings', 'Order management', 'Pricing suggestions', 'Sales analytics', 'Product recommendations', 'Discount recommendations', 'Abandoned cart analysis', 'Bundle recommendations'],
   array['list_products', 'get_product', 'get_sales_ranking', 'get_business_metrics', 'get_abandoned_carts', 'update_product_copy', 'propose_price_change', 'save_report', 'save_file'],
   60),
  ('aria', 'Aria', 'Head of Localization & Content', 'Localization & Content', '#a16207', false, 'alex', 'medium',
   'Writes and checks English content and translates into Dhivehi, preserving meaning.',
   array['English content', 'Dhivehi content', 'Translation', 'Localization', 'Product descriptions', 'Marketing content', 'Language quality checks'],
   array['list_products', 'get_product', 'update_product_copy', 'save_report', 'save_file'],
   70),
  ('ethan', 'Ethan', 'Head of Quality Assurance', 'Quality Assurance', '#b91c1c', false, 'alex', 'high',
   'Tests digital files, spreadsheet formulas, PDFs and packaging. Rejects defective products and returns them to Nova for correction.',
   array['Digital file testing', 'Excel formula testing', 'PDF quality checks', 'Download testing', 'Description verification', 'Packaging checks', 'File integrity checks', 'Approval recommendations'],
   array['get_factory_project', 'run_product_qa', 'list_products', 'get_product', 'save_report'],
   80);

-- ---------------------------------------------------------------------------
-- Store settings defaults
-- ---------------------------------------------------------------------------
insert into public.store_settings (key, value, is_public, is_sensitive, description) values
  ('store.info', jsonb_build_object(
      'name', 'OceanX Digital',
      'tagline', 'Smart Digital Products. Instant Access.',
      'support_email', null,
      'whatsapp', null,
      'address', null,
      'business_registration', null
   ), true, false, 'Public store identity and contact details (configured by the owner).'),
  ('homepage.sections', jsonb_build_array(
      jsonb_build_object('key', 'hero',          'enabled', true, 'title', 'Smart Digital Products. Instant Access.', 'subtitle', 'Professional templates, spreadsheets and toolkits built for businesses in the Maldives and beyond.'),
      jsonb_build_object('key', 'search',        'enabled', true),
      jsonb_build_object('key', 'featured',      'enabled', true, 'title', 'Featured products'),
      jsonb_build_object('key', 'popular',       'enabled', true, 'title', 'Popular right now'),
      jsonb_build_object('key', 'categories',    'enabled', true, 'title', 'Browse by category'),
      jsonb_build_object('key', 'bestsellers',   'enabled', true, 'title', 'Best sellers'),
      jsonb_build_object('key', 'business',      'enabled', true, 'title', 'Business solutions', 'categories', jsonb_build_array('business-management', 'business-templates', 'guesthouse-tourism', 'restaurant-management')),
      jsonb_build_object('key', 'productivity',  'enabled', true, 'title', 'Personal productivity', 'categories', jsonb_build_array('personal-planners', 'finance-budgeting', 'student-resources')),
      jsonb_build_object('key', 'creative',      'enabled', true, 'title', 'Creative resources', 'categories', jsonb_build_array('social-media-templates', 'photography-resources', 'ebooks-guides')),
      jsonb_build_object('key', 'why',           'enabled', true, 'title', 'Why OceanX'),
      jsonb_build_object('key', 'reviews',       'enabled', true, 'title', 'What customers say'),
      jsonb_build_object('key', 'newsletter',    'enabled', true, 'title', 'New products, first.')
   ), true, false, 'Homepage section order, visibility and copy.'),
  ('automation.permissions', jsonb_build_object(
      'support_auto_reply', true,
      'receipt_ai_check', true,
      'factory_auto_qa', true,
      'factory_auto_localize', true,
      'marketing_auto_drafts', true,
      'scheduled_reports', true
   ), false, true, 'Routine low-risk actions the AI workforce may perform without approval.'),
  ('ai.settings', jsonb_build_object(
      'enabled', true,
      'monthly_budget_usd', null,
      'max_tool_iterations', 12
   ), false, true, 'AI workforce global settings.'),
  ('downloads.settings', jsonb_build_object(
      'link_ttl_seconds', 300
   ), false, false, 'Lifetime of signed download links.'),
  ('email.settings', jsonb_build_object(
      'from_name', 'OceanX Digital',
      'reply_to', null
   ), false, false, 'Sender identity for transactional email.');
