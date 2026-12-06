/**
 * Populate search_terms for English business categories.
 * Comprehensive synonyms, colloquial terms, and related keywords.
 *
 * Usage:
 *   export $(grep -v '^#' .env.local | xargs)
 *   npx tsx scripts/populate-search-terms-en.ts
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

async function update(slug: string, terms: string[]) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/categories?slug=eq.${slug}&site_scope=eq.en`, {
    method: 'PATCH',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ search_terms: terms }),
  });
  if (!res.ok) console.error(`  ❌ ${slug}: ${await res.text()}`);
  else console.log(`  ✅ ${slug}: ${terms.length} terms`);
}

// ═══════════════════════════════════════════════════════════════════
// SEARCH TERMS — American market, English language
// Each category gets: direct synonyms, related terms, common misspellings,
// what people actually type when searching
// ═══════════════════════════════════════════════════════════════════

const TERMS: Record<string, string[]> = {

  // ─── FOOD & DINING ──────────────────────────────────────────────
  'food-american': [
    'american food', 'american restaurant', 'burgers and fries', 'comfort food', 'diner food',
    'grill', 'bar and grill', 'pub food', 'classic american', 'homestyle', 'southern cooking',
    'mac and cheese', 'meatloaf', 'fried chicken', 'chicken tenders', 'onion rings',
    'milkshake', 'apple pie', 'ribs', 'wings', 'nachos', 'loaded fries',
  ],
  'food-pizza': [
    'pizza', 'pizzeria', 'pizza place', 'pizza shop', 'pizza delivery', 'slice',
    'New York pizza', 'NY pizza', 'thin crust', 'brick oven pizza', 'wood fired pizza',
    'pepperoni', 'margherita', 'calzone', 'stromboli', 'garlic knots', 'pizza pie',
    'sicilian pizza', 'grandma pizza', 'white pizza', 'deep dish',
    'Dominos', 'Pizza Hut', 'Little Caesars',
  ],
  'food-mexican': [
    'mexican food', 'mexican restaurant', 'tacos', 'taco', 'burrito', 'burritos',
    'quesadilla', 'enchilada', 'fajita', 'nachos', 'guacamole', 'salsa',
    'taqueria', 'cantina', 'tex-mex', 'latin food', 'hispanic food',
    'chimichanga', 'tamale', 'churro', 'elote', 'torta', 'pozole',
    'margarita', 'tequila', 'Chipotle', 'Taco Bell',
  ],
  'food-italian': [
    'italian food', 'italian restaurant', 'pasta', 'spaghetti', 'lasagna', 'ravioli',
    'fettuccine', 'linguine', 'penne', 'alfredo', 'carbonara', 'bolognese',
    'chicken parm', 'chicken parmesan', 'eggplant parm', 'veal',
    'marinara', 'pesto', 'risotto', 'gnocchi', 'bruschetta', 'antipasto',
    'trattoria', 'ristorante', 'italian dining', 'Olive Garden',
  ],
  'food-chinese': [
    'chinese food', 'chinese restaurant', 'chinese takeout', 'chinese delivery',
    'lo mein', 'chow mein', 'fried rice', 'general tso', 'kung pao', 'orange chicken',
    'egg roll', 'spring roll', 'wonton', 'dumpling', 'dim sum', 'hot pot',
    'szechuan', 'sichuan', 'cantonese', 'hunan', 'peking duck',
    'stir fry', 'noodles', 'chow fun', 'sesame chicken', 'beef broccoli',
    'Panda Express', 'asian food', 'asian restaurant',
  ],
  'food-fast-food': [
    'fast food', 'drive thru', 'drive through', 'quick food', 'cheap eats',
    'burger king', 'mcdonalds', 'wendys', 'subway', 'five guys', 'shake shack',
    'chicken nuggets', 'french fries', 'value meal', 'combo meal',
    'takeout', 'take out', 'to go', 'quick bite', 'grab and go',
  ],
  'food-burger': [
    'burger', 'burgers', 'hamburger', 'cheeseburger', 'burger joint', 'burger place',
    'smash burger', 'gourmet burger', 'craft burger', 'wagyu burger',
    'bacon burger', 'mushroom burger', 'veggie burger', 'beyond burger',
    'Five Guys', 'Shake Shack', 'In-N-Out', 'Smashburger',
  ],
  'food-seafood': [
    'seafood', 'seafood restaurant', 'fish', 'shrimp', 'lobster', 'crab',
    'oyster', 'clam', 'scallop', 'calamari', 'fish and chips', 'fish fry',
    'raw bar', 'poke', 'crawfish', 'crab legs', 'lobster roll',
    'fried fish', 'grilled fish', 'salmon', 'tuna', 'cod', 'tilapia',
    'Red Lobster', 'Captain D\'s', 'Long John Silver',
  ],
  'food-bbq': [
    'bbq', 'barbecue', 'barbeque', 'smokehouse', 'smoked meat', 'grill',
    'ribs', 'brisket', 'pulled pork', 'smoked chicken', 'burnt ends',
    'dry rub', 'wet rub', 'bbq sauce', 'coleslaw', 'cornbread', 'mac and cheese',
    'texas bbq', 'carolina bbq', 'memphis bbq', 'kansas city bbq',
  ],
  'food-steakhouse': [
    'steakhouse', 'steak house', 'steak', 'steaks', 'steak restaurant',
    'ribeye', 'filet mignon', 'sirloin', 'NY strip', 'New York strip', 'T-bone',
    'prime rib', 'porterhouse', 'wagyu', 'aged steak', 'dry aged',
    'surf and turf', 'steak and lobster', 'chophouse',
    'Outback', 'Texas Roadhouse', 'LongHorn', 'Ruth\'s Chris',
  ],
  'food-diner': [
    'diner', 'breakfast', 'brunch', 'breakfast place', 'pancakes', 'waffles',
    'eggs', 'omelette', 'omelet', 'french toast', 'bacon and eggs', 'hash browns',
    'breakfast burrito', 'eggs benedict', 'avocado toast', 'mimosa', 'bloody mary',
    'all day breakfast', '24 hour', 'late night food', 'greasy spoon',
    'IHOP', 'Denny\'s', 'Waffle House',
  ],
  'food-deli-sandwich': [
    'deli', 'sandwich', 'sandwiches', 'sub', 'subs', 'hoagie', 'hero',
    'cold cuts', 'pastrami', 'corned beef', 'turkey', 'roast beef',
    'BLT', 'club sandwich', 'grilled cheese', 'panini', 'wrap',
    'Subway', 'Jersey Mike\'s', 'Jimmy John\'s', 'Quiznos',
  ],
  'food-wings': [
    'wings', 'chicken wings', 'buffalo wings', 'hot wings', 'wing place',
    'sports bar', 'bar food', 'game day', 'football', 'watch the game',
    'boneless wings', 'bone-in wings', 'wing sauce', 'ranch', 'blue cheese',
    'Buffalo Wild Wings', 'Wingstop', 'Hooters',
  ],
  'food-japanese': [
    'japanese food', 'japanese restaurant', 'sushi', 'sushi bar', 'sashimi',
    'ramen', 'udon', 'tempura', 'teriyaki', 'hibachi', 'teppanyaki',
    'miso soup', 'edamame', 'gyoza', 'yakitori', 'katsu', 'tonkatsu',
    'omakase', 'nigiri', 'maki', 'roll', 'california roll', 'dragon roll',
    'poke bowl', 'bento', 'sake',
  ],
  'food-thai': [
    'thai food', 'thai restaurant', 'pad thai', 'curry', 'green curry', 'red curry',
    'thai basil', 'tom yum', 'tom kha', 'massaman', 'panang',
    'thai iced tea', 'spring rolls', 'satay', 'sticky rice', 'mango sticky rice',
    'papaya salad', 'som tum', 'larb', 'drunken noodles', 'pad see ew',
  ],
  'food-indian': [
    'indian food', 'indian restaurant', 'curry', 'tikka masala', 'butter chicken',
    'naan', 'biryani', 'tandoori', 'samosa', 'pakora', 'vindaloo', 'korma',
    'dal', 'paneer', 'chicken tikka', 'lamb curry', 'garlic naan',
    'south asian', 'pakistani food', 'bangladeshi food', 'halal',
    'chai', 'masala', 'chutney', 'raita', 'mango lassi',
  ],
  'food-korean': [
    'korean food', 'korean restaurant', 'korean bbq', 'kbbq', 'bulgogi',
    'bibimbap', 'kimchi', 'japchae', 'tteokbokki', 'rice cake',
    'korean fried chicken', 'KFC', 'soju', 'makgeolli',
    'hotpot', 'tofu soup', 'sundubu', 'galbi', 'kalbi', 'banchan',
  ],
  'food-caribbean': [
    'caribbean food', 'jamaican food', 'jamaican restaurant', 'jerk chicken',
    'oxtail', 'curry goat', 'rice and peas', 'plantain', 'fried plantain',
    'patty', 'beef patty', 'roti', 'doubles', 'trinidadian', 'haitian food',
    'island food', 'west indian', 'caribbean cuisine', 'ackee', 'saltfish',
  ],
  'food-mediterranean': [
    'mediterranean food', 'greek food', 'greek restaurant', 'gyro', 'gyros',
    'falafel', 'hummus', 'pita', 'shawarma', 'kebab', 'kabob',
    'greek salad', 'tzatziki', 'baklava', 'spanakopita', 'souvlaki',
    'olive oil', 'tahini', 'tabouleh',
  ],
  'food-middle-eastern': [
    'middle eastern food', 'halal food', 'halal restaurant', 'shawarma', 'kebab',
    'falafel', 'hummus', 'pita', 'baba ganoush', 'tabbouleh', 'fattoush',
    'lamb', 'kofte', 'kibbeh', 'manakeesh', 'lahmacun',
    'turkish food', 'lebanese food', 'persian food', 'afghan food', 'arabic food',
  ],
  'food-vietnamese': [
    'vietnamese food', 'vietnamese restaurant', 'pho', 'banh mi', 'bun',
    'spring rolls', 'summer rolls', 'vermicelli', 'vietnamese coffee',
    'lemongrass', 'bo luc lac', 'com tam', 'bun bo hue', 'cao lau',
  ],
  'food-soul-food': [
    'soul food', 'southern food', 'southern cooking', 'comfort food',
    'fried chicken', 'collard greens', 'mac and cheese', 'cornbread',
    'catfish', 'black eyed peas', 'candied yams', 'sweet potato pie',
    'grits', 'biscuits and gravy', 'gumbo', 'jambalaya', 'cajun', 'creole',
  ],
  'food-asian-fusion': [
    'asian fusion', 'fusion', 'modern asian', 'pan asian', 'asian bistro',
    'asian cuisine', 'east asian', 'southeast asian', 'noodle bar',
    'bao', 'ramen bar', 'poke', 'buddha bowl',
  ],
  'food-coffee': [
    'coffee', 'coffee shop', 'cafe', 'café', 'espresso', 'latte', 'cappuccino',
    'tea', 'tea house', 'bubble tea', 'boba', 'matcha',
    'cold brew', 'iced coffee', 'americano', 'mocha', 'macchiato',
    'Starbucks', 'Dunkin', 'Tim Hortons',
    'pastry', 'muffin', 'scone', 'croissant',
  ],
  'food-bar-nightlife': [
    'bar', 'pub', 'tavern', 'nightlife', 'cocktails', 'craft beer', 'brewery',
    'taproom', 'beer garden', 'sports bar', 'dive bar', 'wine bar', 'lounge',
    'happy hour', 'drinks', 'nightclub', 'club', 'live music', 'karaoke',
    'billiards', 'pool hall', 'darts',
  ],
  'food-bakery': [
    'bakery', 'bread', 'pastry', 'cake', 'cakes', 'cupcake', 'donut', 'doughnut',
    'bagel', 'muffin', 'croissant', 'cookies', 'pie', 'birthday cake',
    'wedding cake', 'custom cake', 'gluten free', 'sourdough',
    'Dunkin Donuts', 'Krispy Kreme', 'Panera',
  ],
  'food-dessert': [
    'dessert', 'ice cream', 'frozen yogurt', 'froyo', 'gelato', 'sorbet',
    'milkshake', 'smoothie', 'custard', 'frozen custard',
    'candy', 'chocolate', 'sweets', 'treats', 'sundae', 'banana split',
    'Baskin Robbins', 'Dairy Queen', 'Carvel', 'Cold Stone',
  ],
  'food-food-truck': [
    'food truck', 'street food', 'mobile food', 'food cart', 'food stand',
    'food festival', 'outdoor food', 'pop up', 'popup',
  ],
  'food-grocery': [
    'grocery', 'supermarket', 'grocery store', 'food store', 'market',
    'produce', 'organic', 'whole foods', 'farmers market',
    'Walmart', 'ShopRite', 'Stop & Shop', 'Aldi', 'Trader Joe\'s', 'Costco',
    'Target', 'Price Chopper', 'Hannaford', 'Key Food',
    'convenience store', 'bodega', 'corner store', 'mini mart',
  ],
  'food-butcher-market': [
    'butcher', 'butcher shop', 'meat market', 'deli counter', 'fresh meat',
    'farmers market', 'farm stand', 'local produce', 'organic farm',
    'specialty food', 'cheese shop', 'fish market', 'seafood market',
  ],
  'food-liquor-store': [
    'liquor store', 'wine shop', 'wine store', 'beer distributor', 'spirits',
    'package store', 'bottle shop', 'alcohol', 'booze', 'craft beer',
    'wine and spirits', 'beer cave', 'keg',
  ],
  'food-catering': [
    'catering', 'caterer', 'event catering', 'party food', 'wedding catering',
    'corporate catering', 'buffet catering', 'food service', 'banquet',
  ],

  // ─── AUTO SERVICES ─────────────────────────────────────────────
  'auto-repair': [
    'auto repair', 'car repair', 'mechanic', 'auto mechanic', 'car mechanic',
    'auto shop', 'garage', 'car service', 'vehicle repair', 'engine repair',
    'brake repair', 'brakes', 'muffler', 'exhaust', 'check engine light',
    'oil leak', 'tune up', 'car trouble', 'car won\'t start', 'overheating',
    'AC repair', 'car AC', 'alternator', 'starter', 'battery',
    'Midas', 'Pep Boys', 'AAMCO', 'Mavis', 'Meineke',
  ],
  'auto-body-shop': [
    'auto body', 'body shop', 'collision repair', 'dent repair', 'fender bender',
    'car accident repair', 'paint job', 'scratch repair', 'bumper repair',
    'hail damage', 'insurance claim', 'frame repair', 'auto paint',
  ],
  'auto-tire': [
    'tire', 'tires', 'tire shop', 'tire change', 'flat tire', 'tire repair',
    'wheel alignment', 'alignment', 'tire rotation', 'new tires', 'used tires',
    'tire pressure', 'TPMS', 'snow tires', 'winter tires', 'all season',
    'Goodyear', 'Firestone', 'Discount Tire', 'Mavis',
  ],
  'auto-oil-change': [
    'oil change', 'lube', 'quick lube', 'synthetic oil', 'oil filter',
    'fluid check', 'car maintenance', 'routine maintenance',
    'Jiffy Lube', 'Valvoline', 'Express Oil Change',
  ],
  'auto-dealer': [
    'car dealer', 'auto dealer', 'dealership', 'car dealership',
    'new car', 'used car', 'pre-owned', 'certified pre-owned', 'CPO',
    'car sales', 'buy a car', 'lease a car', 'lease', 'trade in', 'car lot',
    'Honda', 'Toyota', 'Ford', 'Chevy', 'Nissan', 'Hyundai', 'Kia',
  ],
  'auto-transmission': [
    'transmission', 'transmission repair', 'clutch', 'drivetrain',
    'automatic transmission', 'manual transmission', 'CVT',
    'transmission fluid', 'gear box', 'shifting problems',
  ],
  'auto-car-wash': [
    'car wash', 'auto detailing', 'car detailing', 'detail', 'car cleaning',
    'wax', 'polish', 'interior cleaning', 'exterior wash', 'hand wash',
    'touchless', 'self serve car wash',
  ],
  'auto-towing': [
    'towing', 'tow truck', 'roadside assistance', 'jump start', 'lockout',
    'flat tire help', 'stuck', 'broke down', 'car tow', 'emergency towing',
    'AAA', 'roadside', '24 hour towing',
  ],
  'auto-glass': [
    'auto glass', 'windshield', 'windshield repair', 'windshield replacement',
    'car window', 'cracked windshield', 'chip repair', 'glass repair',
    'Safelite',
  ],

  // ─── HOME SERVICES ─────────────────────────────────────────────
  'home-plumbing': [
    'plumber', 'plumbing', 'plumber near me', 'emergency plumber',
    'drain', 'clogged drain', 'leak', 'water leak', 'pipe repair', 'burst pipe',
    'toilet repair', 'faucet', 'water heater', 'hot water', 'sump pump',
    'sewer', 'septic', 'garbage disposal', 'bathroom plumbing', 'kitchen plumbing',
    '24/7 plumber', 'licensed plumber',
  ],
  'home-electrical': [
    'electrician', 'electrical', 'electric', 'wiring', 'outlet', 'circuit breaker',
    'panel upgrade', 'electrical panel', 'light fixture', 'ceiling fan',
    'power outage', 'generator', 'EV charger', 'smoke detector',
    'licensed electrician', 'emergency electrician',
  ],
  'home-hvac': [
    'hvac', 'heating', 'air conditioning', 'AC', 'furnace', 'boiler',
    'heat pump', 'central air', 'ductwork', 'thermostat', 'mini split',
    'AC repair', 'furnace repair', 'heating repair', 'cooling',
    'no heat', 'no AC', 'AC not working', 'furnace not working',
  ],
  'home-general-contractor': [
    'contractor', 'general contractor', 'remodel', 'remodeling', 'renovation',
    'home improvement', 'home renovation', 'addition', 'room addition',
    'basement finishing', 'basement remodel', 'attic conversion',
    'construction', 'builder', 'handyman', 'fix up',
  ],
  'home-roofing': [
    'roofing', 'roofer', 'roof repair', 'roof replacement', 'new roof',
    'roof leak', 'shingles', 'flat roof', 'metal roof', 'gutter',
    'gutters', 'gutter cleaning', 'gutter installation', 'soffit', 'fascia',
  ],
  'home-painting': [
    'painter', 'painting', 'house painting', 'interior painting', 'exterior painting',
    'paint', 'wallpaper', 'staining', 'deck staining', 'cabinet painting',
    'commercial painting', 'residential painting',
  ],
  'home-cleaning': [
    'cleaning', 'house cleaning', 'maid', 'maid service', 'janitorial',
    'deep cleaning', 'move in cleaning', 'move out cleaning',
    'office cleaning', 'commercial cleaning', 'carpet cleaning',
    'Merry Maids', 'Molly Maid',
  ],
  'home-landscaping': [
    'landscaping', 'lawn care', 'lawn mowing', 'yard work', 'garden',
    'gardener', 'mulch', 'sod', 'irrigation', 'sprinkler',
    'snow removal', 'snow plowing', 'leaf removal', 'hedge trimming',
    'lawn treatment', 'fertilizer', 'weed control', 'hardscape', 'patio',
  ],
  'home-pest-control': [
    'pest control', 'exterminator', 'bug', 'bugs', 'insects', 'ants',
    'roaches', 'cockroaches', 'mice', 'mouse', 'rat', 'rodent',
    'termite', 'termites', 'bed bugs', 'mosquito', 'tick', 'wasp', 'bee',
    'wildlife removal', 'animal control', 'raccoon', 'squirrel',
    'Orkin', 'Terminix',
  ],
  'home-kitchen-bath': [
    'kitchen remodel', 'bathroom remodel', 'kitchen renovation', 'bath renovation',
    'countertop', 'granite', 'quartz', 'marble', 'tile', 'backsplash',
    'cabinet', 'cabinets', 'vanity', 'shower', 'bathtub', 'tub',
  ],
  'home-flooring': [
    'flooring', 'floor', 'hardwood', 'laminate', 'vinyl', 'tile', 'carpet',
    'floor installation', 'floor refinishing', 'epoxy', 'LVP', 'LVT',
  ],
  'home-windows-doors': [
    'windows', 'doors', 'window replacement', 'door replacement',
    'storm door', 'screen door', 'patio door', 'sliding door',
    'double pane', 'energy efficient', 'window installation',
    'Andersen', 'Pella',
  ],
  'home-moving': [
    'moving', 'movers', 'moving company', 'relocation', 'packing',
    'storage', 'moving truck', 'local moving', 'long distance moving',
    'U-Haul', 'PODS', 'junk removal', 'hauling',
  ],
  'home-locksmith': [
    'locksmith', 'locked out', 'lockout', 'lock change', 'rekey',
    'key copy', 'key cutting', 'deadbolt', 'lock repair', 'safe',
    'car lockout', 'house lockout', 'emergency locksmith',
  ],
  'home-handyman': [
    'handyman', 'handy man', 'odd jobs', 'home repair', 'fix it',
    'maintenance', 'small jobs', 'furniture assembly', 'TV mounting',
    'drywall repair', 'caulking', 'weatherstripping',
  ],
  'home-fencing': [
    'fence', 'fencing', 'deck', 'decking', 'porch', 'railing',
    'privacy fence', 'chain link', 'vinyl fence', 'wood fence',
    'deck building', 'pergola', 'gazebo',
  ],
  'home-tree-service': [
    'tree service', 'tree removal', 'tree trimming', 'tree cutting',
    'stump removal', 'stump grinding', 'arborist', 'tree care',
    'branch removal', 'fallen tree', 'storm damage',
  ],
  'home-pool-spa': [
    'pool', 'swimming pool', 'pool service', 'pool cleaning', 'pool repair',
    'hot tub', 'spa', 'jacuzzi', 'pool opening', 'pool closing',
    'pool installation', 'above ground pool', 'inground pool',
  ],

  // ─── MEDICAL & HEALTH ──────────────────────────────────────────
  'medical-primary-care': [
    'doctor', 'family doctor', 'primary care', 'physician', 'PCP',
    'family medicine', 'internal medicine', 'general practitioner', 'GP',
    'checkup', 'physical', 'annual exam', 'sick visit', 'flu', 'cold',
    'blood work', 'lab work', 'prescription',
  ],
  'medical-urgent-care': [
    'urgent care', 'walk in clinic', 'walk-in', 'immediate care',
    'after hours', 'weekend doctor', 'no appointment', 'quick care',
    'minor emergency', 'stitches', 'x-ray', 'flu test', 'covid test', 'strep test',
  ],
  'medical-dental': [
    'dentist', 'dental', 'teeth', 'tooth', 'toothache', 'cavity',
    'cleaning', 'dental cleaning', 'filling', 'crown', 'root canal',
    'orthodontist', 'braces', 'invisalign', 'wisdom teeth', 'extraction',
    'cosmetic dentist', 'veneers', 'whitening', 'implant', 'dentures',
    'pediatric dentist', 'kids dentist', 'emergency dental',
  ],
  'medical-optometry': [
    'eye doctor', 'optometrist', 'optician', 'ophthalmologist', 'eye care',
    'eye exam', 'glasses', 'eyeglasses', 'contacts', 'contact lenses',
    'vision', 'prescription glasses', 'sunglasses', 'LASIK',
    'LensCrafters', 'Pearle Vision', 'Warby Parker',
  ],
  'medical-pharmacy': [
    'pharmacy', 'drugstore', 'prescription', 'medication', 'medicine',
    'CVS', 'Walgreens', 'Rite Aid', 'Walmart Pharmacy',
    'refill', 'prescription refill', 'over the counter', 'OTC',
  ],
  'medical-pediatrics': [
    'pediatrician', 'pediatrics', 'kids doctor', 'children doctor', 'baby doctor',
    'child healthcare', 'well child visit', 'immunization', 'vaccination',
    'newborn', 'infant care',
  ],
  'medical-mental-health': [
    'therapist', 'therapy', 'counselor', 'counseling', 'psychologist', 'psychiatrist',
    'mental health', 'depression', 'anxiety', 'stress', 'PTSD',
    'marriage counseling', 'couples therapy', 'family therapy',
    'behavioral health', 'substance abuse', 'addiction',
  ],
  'medical-orthopedic': [
    'orthopedic', 'orthopedics', 'bone doctor', 'joint pain', 'knee pain',
    'back pain', 'shoulder pain', 'hip pain', 'sports injury', 'fracture',
    'broken bone', 'ACL', 'rotator cuff', 'spine', 'spinal',
    'sports medicine', 'physical therapy',
  ],
  'medical-dermatology': [
    'dermatologist', 'dermatology', 'skin doctor', 'skin care', 'acne',
    'rash', 'eczema', 'psoriasis', 'mole', 'skin cancer', 'melanoma',
    'botox', 'filler', 'cosmetic dermatology',
  ],
  'medical-chiropractic': [
    'chiropractor', 'chiropractic', 'back adjustment', 'spinal adjustment',
    'back pain', 'neck pain', 'sciatica', 'herniated disc', 'alignment',
    'spinal decompression', 'posture',
  ],
  'medical-physical-therapy': [
    'physical therapy', 'PT', 'physical therapist', 'rehab', 'rehabilitation',
    'sports rehab', 'post surgery rehab', 'recovery', 'stretching',
    'occupational therapy', 'OT',
  ],
  'medical-obgyn': [
    'obgyn', 'ob/gyn', 'ob gyn', 'gynecologist', 'obstetrician',
    'women health', 'pregnancy', 'prenatal', 'maternity', 'midwife',
    'pap smear', 'mammogram', 'birth control', 'fertility',
  ],
  'medical-cardiology': [
    'cardiologist', 'cardiology', 'heart doctor', 'heart',
    'chest pain', 'heart disease', 'blood pressure', 'cholesterol',
    'EKG', 'echocardiogram', 'heart murmur', 'pacemaker', 'stent',
  ],
  'medical-ent': [
    'ENT', 'ear nose throat', 'ear doctor', 'sinus', 'sinusitis',
    'hearing', 'hearing loss', 'hearing aid', 'tonsils', 'adenoids',
    'snoring', 'sleep apnea', 'deviated septum', 'nosebleed',
  ],
  'medical-allergy': [
    'allergist', 'allergy', 'allergies', 'asthma', 'hay fever',
    'food allergy', 'peanut allergy', 'hives', 'immunology',
    'allergy shots', 'allergy testing', 'skin prick test',
  ],
  'medical-veterinary': [
    'vet', 'veterinarian', 'animal hospital', 'pet doctor', 'dog doctor',
    'cat doctor', 'pet clinic', 'animal clinic', 'pet emergency',
    'spay', 'neuter', 'vaccination', 'pet surgery', 'grooming',
  ],
  'medical-acupuncture': [
    'acupuncture', 'acupuncturist', 'holistic', 'alternative medicine',
    'chinese medicine', 'TCM', 'herbal medicine', 'naturopath', 'naturopathic',
    'wellness', 'integrative medicine', 'cupping', 'moxibustion',
  ],

  // ─── BEAUTY & WELLNESS ─────────────────────────────────────────
  'beauty-hair-salon': [
    'hair salon', 'salon', 'hairdresser', 'stylist', 'haircut', 'hair cut',
    'color', 'highlights', 'balayage', 'blowout', 'perm', 'keratin',
    'extensions', 'hair extensions', 'trim', 'bangs', 'layers',
    'women haircut', 'men haircut', 'kids haircut',
  ],
  'beauty-barber': [
    'barber', 'barber shop', 'barbershop', 'men haircut', 'fade', 'taper',
    'buzz cut', 'line up', 'beard trim', 'shave', 'hot towel shave',
  ],
  'beauty-nail-salon': [
    'nail salon', 'nails', 'manicure', 'pedicure', 'mani pedi',
    'gel nails', 'acrylic nails', 'dip nails', 'nail art', 'shellac',
    'french manicure', 'nail design',
  ],
  'beauty-spa-massage': [
    'spa', 'massage', 'day spa', 'facial', 'body treatment',
    'deep tissue', 'swedish massage', 'hot stone', 'prenatal massage',
    'couples massage', 'relaxation', 'aromatherapy', 'sauna', 'steam room',
  ],
  'beauty-fitness-gym': [
    'gym', 'fitness', 'workout', 'exercise', 'health club', 'fitness center',
    'personal trainer', 'training', 'crossfit', 'bootcamp', 'HIIT',
    'weight training', 'cardio', 'treadmill', 'spinning', 'cycle',
    'Planet Fitness', 'LA Fitness', 'Gold\'s Gym', 'Anytime Fitness', 'YMCA',
  ],
  'beauty-skincare': [
    'skincare', 'facial', 'esthetician', 'skin treatment', 'anti aging',
    'chemical peel', 'microdermabrasion', 'hydrafacial', 'LED therapy',
    'acne treatment', 'wrinkle treatment',
  ],
  'beauty-yoga-pilates': [
    'yoga', 'pilates', 'yoga studio', 'yoga class', 'hot yoga', 'bikram',
    'vinyasa', 'hatha', 'restorative yoga', 'prenatal yoga',
    'meditation', 'mindfulness', 'stretching', 'barre',
  ],
  'beauty-tattoo': [
    'tattoo', 'tattoo shop', 'tattoo parlor', 'tattoo artist', 'ink',
    'piercing', 'body piercing', 'ear piercing', 'nose piercing',
    'tattoo removal', 'cover up tattoo', 'custom tattoo',
  ],
  'beauty-medical-aesthetics': [
    'med spa', 'medical spa', 'aesthetics', 'botox', 'filler', 'juvederm',
    'lip filler', 'laser', 'laser hair removal', 'coolsculpting',
    'microneedling', 'PRP', 'IV therapy', 'weight loss clinic',
  ],
  'beauty-tanning': [
    'tanning', 'tanning salon', 'spray tan', 'sun tan', 'UV tanning',
    'tanning bed', 'bronzing', 'self tanner',
  ],

  // ─── LEGAL SERVICES ─────────────────────────────────────────────
  'legal-personal-injury': [
    'personal injury', 'injury lawyer', 'accident lawyer', 'car accident',
    'slip and fall', 'medical malpractice', 'wrongful death', 'liability',
    'insurance claim', 'compensation', 'settlement', 'lawsuit',
  ],
  'legal-criminal': [
    'criminal lawyer', 'criminal defense', 'defense attorney', 'felony',
    'misdemeanor', 'arrest', 'bail', 'court', 'charges', 'plea',
  ],
  'legal-family': [
    'family lawyer', 'divorce', 'divorce lawyer', 'custody', 'child custody',
    'child support', 'alimony', 'separation', 'prenup', 'adoption',
    'restraining order', 'order of protection', 'domestic',
  ],
  'legal-dui-traffic': [
    'DUI', 'DWI', 'drunk driving', 'traffic ticket', 'speeding ticket',
    'traffic lawyer', 'traffic court', 'license suspension', 'points',
    'reckless driving', 'moving violation',
  ],
  'legal-real-estate': [
    'real estate lawyer', 'real estate attorney', 'closing', 'property law',
    'deed', 'title', 'zoning', 'landlord tenant', 'eviction',
    'lease', 'contract', 'easement',
  ],
  'legal-bankruptcy': [
    'bankruptcy', 'bankruptcy lawyer', 'chapter 7', 'chapter 13', 'debt relief',
    'foreclosure', 'debt', 'creditor', 'wage garnishment',
  ],
  'legal-estate-planning': [
    'estate planning', 'will', 'wills', 'trust', 'living trust', 'estate',
    'probate', 'power of attorney', 'advance directive', 'inheritance',
    'executor', 'beneficiary', 'estate tax',
  ],
  'legal-business-law': [
    'business lawyer', 'corporate law', 'business attorney', 'LLC', 'incorporation',
    'contract', 'partnership', 'business formation', 'compliance',
    'intellectual property', 'trademark', 'patent',
  ],
  'legal-labor': [
    'employment lawyer', 'labor lawyer', 'wrongful termination', 'discrimination',
    'harassment', 'wage theft', 'overtime', 'workers comp', 'workers compensation',
    'EEOC', 'hostile work environment', 'retaliation', 'unemployment',
  ],
  'legal-immigration-visa': [
    'immigration lawyer', 'immigration attorney', 'visa', 'green card',
    'citizenship', 'naturalization', 'deportation', 'asylum', 'refugee',
    'work permit', 'H1B', 'DACA', 'immigration help', 'sponsor',
  ],
  'legal-notary': [
    'notary', 'notary public', 'notarize', 'notarization', 'apostille',
    'certified copy', 'oath', 'affidavit', 'jurat',
  ],

  // ─── FINANCE & INSURANCE ────────────────────────────────────────
  'finance-insurance': [
    'insurance', 'insurance agent', 'auto insurance', 'car insurance',
    'home insurance', 'homeowners insurance', 'renters insurance',
    'life insurance', 'health insurance', 'business insurance',
    'insurance quote', 'insurance claim', 'deductible', 'premium',
    'State Farm', 'Allstate', 'Geico', 'Progressive', 'Liberty Mutual',
  ],
  'finance-tax-prep': [
    'tax', 'taxes', 'tax preparation', 'tax return', 'tax filing',
    'income tax', 'tax refund', 'W-2', '1099', 'tax help',
    'H&R Block', 'Jackson Hewitt', 'TurboTax', 'CPA',
    'tax season', 'IRS', 'tax deadline', 'extension',
  ],
  'finance-accounting': [
    'accountant', 'accounting', 'CPA', 'certified public accountant',
    'bookkeeper', 'bookkeeping', 'audit', 'financial statement',
    'tax accountant', 'business accounting', 'payroll',
  ],
  'finance-banking': [
    'bank', 'banking', 'credit union', 'checking account', 'savings account',
    'ATM', 'loan', 'personal loan', 'business loan', 'line of credit',
    'Chase', 'Bank of America', 'Wells Fargo', 'TD Bank', 'M&T Bank',
  ],
  'finance-mortgage': [
    'mortgage', 'home loan', 'refinance', 'mortgage rate', 'pre-approval',
    'home equity', 'HELOC', 'FHA', 'VA loan', 'first time homebuyer',
    'down payment', 'closing costs', 'mortgage broker', 'lender',
  ],
  'finance-investment': [
    'financial advisor', 'financial planner', 'wealth management', 'investment',
    'retirement', '401k', 'IRA', 'stocks', 'bonds', 'portfolio',
    'Edward Jones', 'Merrill Lynch', 'Fidelity', 'Vanguard',
  ],
  'finance-bookkeeping': [
    'bookkeeping', 'payroll', 'payroll service', 'QuickBooks', 'Xero',
    'accounts payable', 'accounts receivable', 'invoicing',
  ],

  // ─── REAL ESTATE ────────────────────────────────────────────────
  'realestate-agent': [
    'realtor', 'real estate agent', 'real estate broker', 'house for sale',
    'buy a house', 'sell a house', 'listing agent', 'buyer agent',
    'MLS', 'open house', 'showing', 'home value',
    'Keller Williams', 'RE/MAX', 'Coldwell Banker', 'Century 21',
  ],
  'realestate-property-mgmt': [
    'property management', 'property manager', 'landlord', 'rental',
    'apartment', 'tenant', 'lease', 'rent collection', 'maintenance',
  ],
  'realestate-home-inspection': [
    'home inspection', 'house inspection', 'home inspector', 'inspection',
    'radon test', 'mold inspection', 'termite inspection', 'pre-purchase',
  ],
  'realestate-title-closing': [
    'title company', 'closing', 'title search', 'title insurance',
    'escrow', 'settlement', 'deed transfer',
  ],
  'realestate-appraisal': [
    'appraisal', 'home appraisal', 'property appraisal', 'appraiser',
    'home value', 'property value', 'market value',
  ],
  'realestate-commercial': [
    'commercial real estate', 'office space', 'retail space', 'warehouse',
    'commercial lease', 'commercial property', 'business space',
  ],

  // ─── EDUCATION ──────────────────────────────────────────────────
  'edu-daycare': [
    'daycare', 'day care', 'preschool', 'pre-school', 'nursery', 'childcare',
    'child care', 'babysitter', 'nanny', 'after school', 'summer camp',
    'Head Start', 'Montessori', 'pre-K',
  ],
  'edu-tutoring': [
    'tutor', 'tutoring', 'learning center', 'homework help', 'math tutor',
    'reading tutor', 'academic help', 'study skills',
    'Kumon', 'Sylvan', 'Mathnasium', 'Huntington',
  ],
  'edu-test-prep': [
    'test prep', 'SAT', 'ACT', 'GRE', 'GMAT', 'LSAT', 'MCAT',
    'college prep', 'college counseling', 'college admissions', 'essay help',
    'AP', 'Regents', 'standardized test', 'Kaplan', 'Princeton Review',
  ],
  'edu-driving-school': [
    'driving school', 'driving lesson', 'driver education', 'driver ed',
    'learn to drive', 'driving instructor', 'permit', 'road test',
    'driver license', 'drivers license', 'driver\'s license', 'DMV',
    'behind the wheel', '5 hour course', 'defensive driving',
  ],
  'edu-music-art': [
    'music lessons', 'piano lessons', 'guitar lessons', 'violin lessons',
    'singing lessons', 'voice lessons', 'drum lessons', 'music school',
    'art class', 'art lessons', 'painting class', 'drawing class',
    'dance class', 'ballet', 'hip hop dance', 'jazz dance', 'tap dance',
  ],
  'edu-sports': [
    'martial arts', 'karate', 'taekwondo', 'jiu jitsu', 'BJJ', 'boxing',
    'MMA', 'self defense', 'kickboxing', 'kung fu',
    'swim lessons', 'swimming', 'gymnastics', 'soccer', 'baseball',
    'basketball', 'tennis', 'sports training', 'athletic training',
  ],
  'edu-language': [
    'language school', 'ESL', 'English class', 'English lessons',
    'Spanish class', 'French class', 'Chinese class', 'language tutor',
    'adult education', 'GED', 'ESOL', 'immigration English',
  ],
  'edu-stem': [
    'coding', 'programming', 'computer science', 'robotics', 'STEM',
    'coding camp', 'coding class', 'Python', 'Scratch', 'tech camp',
  ],
  'edu-special-needs': [
    'special needs', 'special education', 'speech therapy', 'ABA therapy',
    'autism', 'occupational therapy', 'learning disability', 'IEP',
    'developmental delay', 'early intervention',
  ],

  // ─── SHOPPING & RETAIL ──────────────────────────────────────────
  'shop-clothing': [
    'clothing', 'clothes', 'fashion', 'apparel', 'boutique', 'dress',
    'shoes', 'sneakers', 'accessories', 'handbag', 'plus size',
    'men clothing', 'women clothing', 'kids clothing', 'maternity',
  ],
  'shop-electronics': [
    'electronics', 'computer', 'laptop', 'phone', 'cell phone', 'tablet',
    'TV', 'television', 'speaker', 'headphones', 'gaming',
    'Best Buy', 'Apple Store', 'Verizon', 'AT&T', 'T-Mobile',
  ],
  'shop-hardware': [
    'hardware store', 'hardware', 'tools', 'lumber', 'building supplies',
    'Home Depot', 'Lowe\'s', 'Ace Hardware', 'True Value',
    'paint', 'plumbing supplies', 'electrical supplies', 'fasteners',
  ],
  'shop-furniture': [
    'furniture', 'furniture store', 'couch', 'sofa', 'bed', 'mattress',
    'table', 'desk', 'chair', 'home decor', 'home goods',
    'IKEA', 'Ashley', 'Raymour & Flanigan', 'Bob\'s Discount', 'Wayfair',
  ],
  'shop-pet-supply': [
    'pet store', 'pet supplies', 'dog food', 'cat food', 'pet food',
    'aquarium', 'fish', 'reptile', 'bird', 'small animal',
    'PetSmart', 'Petco', 'pet toys', 'pet bed',
  ],
  'shop-sporting': [
    'sporting goods', 'sports store', 'outdoor', 'camping', 'hiking',
    'fishing', 'hunting', 'bicycle', 'bike shop', 'kayak',
    'Dick\'s Sporting Goods', 'REI', 'Bass Pro', 'Cabela\'s',
  ],
  'shop-jewelry': [
    'jewelry', 'jeweler', 'ring', 'necklace', 'bracelet', 'earrings',
    'diamond', 'gold', 'silver', 'watch', 'watch repair',
    'engagement ring', 'wedding ring', 'custom jewelry',
    'Kay Jewelers', 'Zales', 'Tiffany',
  ],
  'shop-florist': [
    'florist', 'flower shop', 'flowers', 'bouquet', 'arrangement',
    'roses', 'wedding flowers', 'funeral flowers', 'delivery flowers',
    'garden center', 'nursery', 'plants', 'landscaping supplies',
  ],
  'shop-thrift': [
    'thrift store', 'thrift', 'consignment', 'secondhand', 'second hand',
    'used', 'vintage', 'resale', 'goodwill', 'Salvation Army',
    'antique', 'flea market', 'garage sale',
  ],
  'shop-smoke-vape': [
    'smoke shop', 'vape shop', 'vape', 'e-cigarette', 'tobacco',
    'cigar', 'hookah', 'CBD', 'hemp', 'delta 8',
  ],

  // ─── LOCAL SERVICES ─────────────────────────────────────────────
  'svc-dry-cleaning': [
    'dry cleaning', 'dry cleaner', 'laundry', 'laundromat', 'wash and fold',
    'shirt laundry', 'alterations', 'pressing', 'ironing',
  ],
  'svc-pet': [
    'pet grooming', 'dog grooming', 'cat grooming', 'pet boarding', 'kennel',
    'doggy daycare', 'dog walking', 'pet sitting', 'dog training',
  ],
  'svc-phone-repair': [
    'phone repair', 'cell phone repair', 'screen repair', 'cracked screen',
    'iPhone repair', 'Samsung repair', 'computer repair', 'laptop repair',
    'tablet repair', 'data recovery',
  ],
  'svc-shipping': [
    'shipping', 'UPS', 'FedEx', 'USPS', 'post office', 'mail',
    'package', 'mailbox', 'PO box', 'notary',
    'UPS Store', 'FedEx Office',
  ],
  'svc-storage': [
    'storage', 'self storage', 'storage unit', 'mini storage',
    'climate controlled', 'Public Storage', 'Extra Space', 'CubeSmart',
  ],
  'svc-printing': [
    'printing', 'print shop', 'copy', 'copies', 'signs', 'banners',
    'business cards', 'flyers', 'brochures', 'poster',
    'Staples', 'Office Depot', 'FedEx Office',
  ],
  'svc-tailor': [
    'tailor', 'alterations', 'seamstress', 'hemming', 'suit alterations',
    'dress alterations', 'wedding dress alterations',
  ],
  'svc-photography': [
    'photographer', 'photography', 'photo', 'portrait', 'headshot',
    'wedding photographer', 'event photographer', 'family photo',
    'videographer', 'videography', 'drone',
  ],
  'svc-wedding': [
    'wedding', 'wedding venue', 'event venue', 'banquet hall', 'reception',
    'wedding planner', 'event planner', 'DJ', 'wedding DJ',
    'party', 'sweet sixteen', 'quinceañera', 'baby shower', 'bridal shower',
  ],
  'svc-travel': [
    'travel', 'travel agency', 'vacation', 'flight', 'hotel', 'resort',
    'cruise', 'tour', 'passport', 'travel insurance',
  ],
  'svc-senior-care': [
    'senior care', 'home health', 'home care', 'elder care', 'assisted living',
    'nursing home', 'memory care', 'hospice', 'caregiver',
    'senior living', 'retirement home', 'adult daycare',
  ],
  'svc-funeral': [
    'funeral', 'funeral home', 'mortuary', 'cremation', 'burial',
    'memorial', 'obituary', 'cemetery', 'casket', 'urn',
  ],
  'svc-religious': [
    'church', 'mosque', 'synagogue', 'temple', 'chapel', 'cathedral',
    'worship', 'Sunday service', 'mass', 'prayer', 'bible study',
    'religious', 'faith', 'ministry', 'congregation', 'parish',
  ],
  'svc-community-org': [
    'community center', 'nonprofit', 'non-profit', 'charity', 'volunteer',
    'food bank', 'shelter', 'community service', 'social services',
    'YMCA', 'Boys and Girls Club', 'Lions Club', 'Rotary',
  ],
};

async function main() {
  console.log('📝 Populating English search_terms...\n');
  let total = 0;
  for (const [slug, terms] of Object.entries(TERMS)) {
    await update(slug, terms);
    total += terms.length;
  }
  console.log(`\n✅ Done: ${Object.keys(TERMS).length} categories, ${total} total terms`);
}

main().catch(console.error);
