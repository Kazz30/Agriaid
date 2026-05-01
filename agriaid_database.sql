-- AgriAid SQL Export
-- Generated from app data model and example sample data

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    avatar TEXT,
    farmerDetails TEXT,
    buyerDetails TEXT,
    googleId TEXT
);

CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    farmerId TEXT NOT NULL,
    farmerName TEXT NOT NULL,
    category TEXT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    unit TEXT,
    quantity INTEGER NOT NULL,
    available INTEGER NOT NULL DEFAULT 1,
    images TEXT,
    location TEXT,
    createdAt TEXT,
    views INTEGER DEFAULT 0,
    status TEXT
);

CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    buyerId TEXT NOT NULL,
    buyerName TEXT NOT NULL,
    farmerId TEXT NOT NULL,
    farmerName TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT,
    createdAt TEXT,
    updatedAt TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orderId TEXT NOT NULL,
    listingId TEXT,
    name TEXT,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    unit TEXT,
    FOREIGN KEY(orderId) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT,
    content TEXT,
    audience TEXT,
    createdAt TEXT,
    createdBy TEXT
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    senderId TEXT NOT NULL,
    receiverId TEXT NOT NULL,
    senderName TEXT,
    receiverName TEXT,
    content TEXT,
    timestamp TEXT,
    read INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    orderId TEXT,
    buyerId TEXT,
    buyerName TEXT,
    farmerId TEXT,
    productId TEXT,
    productName TEXT,
    rating INTEGER,
    comment TEXT,
    createdAt TEXT
);

CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    orderId TEXT,
    userId TEXT,
    userName TEXT,
    targetId TEXT,
    targetName TEXT,
    subject TEXT,
    description TEXT,
    status TEXT,
    createdAt TEXT
);

CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    productId TEXT NOT NULL,
    name TEXT,
    price REAL,
    unit TEXT,
    farmerId TEXT,
    farmerName TEXT,
    quantity INTEGER,
    maxQuantity INTEGER,
    image TEXT,
    userId TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_reports (
    id TEXT PRIMARY KEY,
    type TEXT,
    reporterName TEXT,
    message TEXT,
    page TEXT,
    read INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT
);

-- Sample users
INSERT INTO users (id, role, name, email, password, verified, createdAt, phone, address, avatar, farmerDetails, buyerDetails) VALUES
('user_admin_1','admin','Juan dela Cruz','admin@agriaid.com','admin123',1,'2026-01-15T08:00:00Z','09171234567','Municipal Agricultural Office, Main St.','',NULL,NULL),
('user_main_admin','superadmin','Main Admin','main.admin@agriaid.com','admin123',1,'2026-02-17T12:00:00Z','09112223333','System Administration Office','',NULL,NULL),
('user_farmer_1','farmer','Maria Santos','maria@farmer.com','farmer123',1,'2026-01-20T09:30:00Z','09181234567','Barangay Poblacion','', '{"farmName":"Santos Farm","farmSize":"5 hectares","farmType":"Mixed Farming","location":"Barangay Poblacion","bankDetails":"BDO - 1234567890"}',NULL),
('user_farmer_2','farmer','Pedro Reyes','pedro@farmer.com','farmer123',1,'2026-01-22T10:00:00Z','09191234567','Barangay San Jose','', '{"farmName":"Reyes Agri-Farm","farmSize":"3 hectares","farmType":"Vegetable Farming","location":"Barangay San Jose","bankDetails":"Landbank - 0987654321"}',NULL),
('user_farmer_3','farmer','Rosa Garcia','rosa@farmer.com','farmer123',0,'2026-02-01T14:30:00Z','09201234567','Barangay Santa Cruz','', '{"farmName":"Garcia Livestock Farm","farmSize":"7 hectares","farmType":"Livestock","location":"Barangay Santa Cruz","bankDetails":""}',NULL),
('user_farmer_jez','farmer','Jez Farmer','jez11@gmail.com','farmer123',1,'2026-04-13T10:00:00Z','09301234567','Farm Zone 1','', '{"farmName":"Jez Farm","farmSize":"4 hectares","farmType":"Mixed","location":"Farm Zone 1","bankDetails":""}',NULL),
('user_buyer_1','buyer','Carlos Mendoza','carlos@buyer.com','buyer123',1,'2026-01-25T11:00:00Z','09211234567','123 Market Street, City','',NULL,'{"businessName":"Mendoza Trading","businessType":"Wholesaler","deliveryAddress":"123 Market Street, City"}'),
('user_buyer_2','buyer','Linda Tan','linda@buyer.com','buyer123',1,'2026-01-28T13:00:00Z','09221234567','456 Commerce Ave, City','',NULL,'{"businessName":"Fresh Market Co.","businessType":"Retailer","deliveryAddress":"456 Commerce Ave, City"}'),
('user_buyer_3','buyer','Miguel Santos','miguel@buyer.com','buyer123',0,'2026-02-02T09:00:00Z','09231234567','789 Trade Street, City','',NULL,'{"businessName":"Santos Restaurant Supply","businessType":"Restaurant Supplier","deliveryAddress":"789 Trade Street, City"}');

-- Sample listings
INSERT INTO listings (id, farmerId, farmerName, category, name, description, price, unit, quantity, available, images, location, createdAt, views, status) VALUES
('listing_1','user_farmer_1','Maria Santos','vegetables','Fresh Tomatoes','Organic red tomatoes, freshly harvested. Perfect for salads and cooking.',120,'kg',500,1,'[]','Barangay Poblacion','2026-01-25T10:00:00Z',45,'active'),
('listing_2','user_farmer_1','Maria Santos','vegetables','Green Lettuce','Fresh, crispy lettuce. Hydroponically grown.',80,'kg',200,1,'[]','Barangay Poblacion','2026-01-26T09:00:00Z',32,'active'),
('listing_3','user_farmer_2','Pedro Reyes','vegetables','Organic Carrots','Sweet and crunchy organic carrots. Rich in vitamins.',100,'kg',300,1,'[]','Barangay San Jose','2026-01-27T11:00:00Z',28,'active'),
('listing_4','user_farmer_2','Pedro Reyes','vegetables','Fresh Eggplant','Purple eggplant, perfect for Filipino dishes.',60,'kg',150,1,'[]','Barangay San Jose','2026-01-28T08:30:00Z',21,'active'),
('listing_5','user_farmer_1','Maria Santos','fruits','Sweet Mangoes','Carabao mangoes, sweet and juicy. Export quality.',200,'kg',400,1,'[]','Barangay Poblacion','2026-01-29T07:00:00Z',56,'active'),
('listing_6','user_farmer_2','Pedro Reyes','grains','White Rice','Premium white rice, well-milled and clean.',45,'kg',1000,1,'[]','Barangay San Jose','2026-01-30T10:00:00Z',67,'active');

-- Sample orders
INSERT INTO orders (id, buyerId, buyerName, farmerId, farmerName, total, status, createdAt, updatedAt) VALUES
('order_1','user_buyer_1','Carlos Mendoza','user_farmer_1','Maria Santos',6000,'completed','2026-01-28T14:00:00Z','2026-01-30T16:00:00Z'),
('order_2','user_buyer_2','Linda Tan','user_farmer_2','Pedro Reyes',4200,'processing','2026-02-01T10:00:00Z','2026-02-01T10:00:00Z'),
('order_3','user_buyer_1','Carlos Mendoza','user_farmer_1','Maria Santos',20000,'pending','2026-02-02T09:00:00Z','2026-02-02T09:00:00Z');

INSERT INTO order_items (orderId, listingId, name, quantity, price, unit) VALUES
('order_1','listing_1','Fresh Tomatoes',50,120,'kg'),
('order_2','listing_3','Organic Carrots',30,100,'kg'),
('order_2','listing_4','Fresh Eggplant',20,60,'kg'),
('order_3','listing_5','Sweet Mangoes',100,200,'kg');

-- Sample announcements
INSERT INTO announcements (id, title, type, content, audience, createdAt, createdBy) VALUES
('announce_1','Weather Advisory: Heavy Rains Expected','weather','Heavy rains are expected in the next 3 days. Farmers are advised to secure their crops and livestock. Ensure proper drainage in your farms.','farmers','2026-02-01T08:00:00Z','Juan dela Cruz'),
('announce_2','New Government Agricultural Program','programs','The Municipal Agricultural Office is launching a new subsidy program for organic farming. Interested farmers can apply at the MAO office starting February 15.','all','2026-01-28T10:00:00Z','Juan dela Cruz'),
('announce_3','Market Price Update - Vegetables','prices','Current market prices: Tomatoes PHP100-130/kg, Lettuce PHP70-90/kg, Carrots PHP90-110/kg. Prices are stable this week.','all','2026-01-30T07:00:00Z','Juan dela Cruz');

-- Sample messages
INSERT INTO messages (id, senderId, receiverId, content, timestamp, read) VALUES
('msg_1','user_buyer_1','user_farmer_1','Hello! Is the stock for tomatoes still available?','2026-02-01T11:00:00Z',1),
('msg_2','user_farmer_1','user_buyer_1','Yes, we have 500kg ready for harvest!','2026-02-01T11:50:00Z',1);

-- Sample reviews
INSERT INTO reviews (id, orderId, buyerId, buyerName, farmerId, productId, productName, rating, comment, createdAt) VALUES
('rev_1','order_1','user_buyer_1','Carlos Mendoza','user_farmer_1','listing_1','Fresh Tomatoes',5,'Excellent quality tomatoes! Very fresh and well-packed.','2026-01-31T10:00:00Z');

-- Sample complaints
INSERT INTO complaints (id, orderId, userId, userName, targetId, targetName, subject, description, status, createdAt) VALUES
('CMP_1','order_1','user_buyer_1','Carlos Mendoza','user_farmer_1','Maria Santos','Late Delivery','The delivery was 2 hours late than agreed.','pending','2026-02-01T10:00:00Z');

-- Runtime-only tables
-- The app also uses localStorage keys without sample initialization:
--   agriaid_cart -> cart_items
--   agriaid_system_reports -> system_reports
