<?php
// Database Setup Script for AgriAid
// Run this script to initialize the database and tables

require_once 'Database.php';

try {
    // Create database if it doesn't exist
    $pdo = new PDO("mysql:host=" . DB_HOST, DB_USER, DB_PASS);
    $pdo->exec("CREATE DATABASE IF NOT EXISTS " . DB_NAME . " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "Database created successfully.\n";

    // Connect to the database
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    // Create tables
    $sql = "
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY,
        role ENUM('farmer', 'buyer', 'admin', 'superadmin') NOT NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        verified BOOLEAN NOT NULL DEFAULT FALSE,
        createdAt DATETIME NOT NULL,
        phone VARCHAR(20),
        address TEXT,
        avatar VARCHAR(500),
        farmerDetails JSON,
        buyerDetails JSON
    );

    -- Listings table
    CREATE TABLE IF NOT EXISTS listings (
        id VARCHAR(50) PRIMARY KEY,
        farmerId VARCHAR(50) NOT NULL,
        farmerName VARCHAR(255) NOT NULL,
        category VARCHAR(50),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        unit VARCHAR(20),
        quantity INT NOT NULL,
        available BOOLEAN NOT NULL DEFAULT TRUE,
        images JSON,
        location VARCHAR(255),
        createdAt DATETIME NOT NULL,
        views INT DEFAULT 0,
        status VARCHAR(20) DEFAULT 'active'
    );

    -- Orders table
    CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(50) PRIMARY KEY,
        buyerId VARCHAR(50) NOT NULL,
        buyerName VARCHAR(255) NOT NULL,
        farmerId VARCHAR(50) NOT NULL,
        farmerName VARCHAR(255) NOT NULL,
        total DECIMAL(10,2) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        createdAt DATETIME NOT NULL,
        updatedAt DATETIME NOT NULL
    );

    -- Order items table
    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTO_INCREMENT,
        orderId VARCHAR(50) NOT NULL,
        listingId VARCHAR(50),
        name VARCHAR(255),
        quantity INT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        unit VARCHAR(20),
        FOREIGN KEY (orderId) REFERENCES orders(id) ON DELETE CASCADE
    );

    -- Announcements table
    CREATE TABLE IF NOT EXISTS announcements (
        id VARCHAR(50) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        type VARCHAR(50) DEFAULT 'general',
        content TEXT,
        audience VARCHAR(20) DEFAULT 'all',
        createdAt DATETIME NOT NULL,
        createdBy VARCHAR(255)
    );

    -- Messages table
    CREATE TABLE IF NOT EXISTS messages (
        id VARCHAR(50) PRIMARY KEY,
        senderId VARCHAR(50) NOT NULL,
        receiverId VARCHAR(50) NOT NULL,
        content TEXT,
        timestamp DATETIME NOT NULL,
        read BOOLEAN NOT NULL DEFAULT FALSE
    );

    -- Reviews table
    CREATE TABLE IF NOT EXISTS reviews (
        id VARCHAR(50) PRIMARY KEY,
        orderId VARCHAR(50),
        buyerId VARCHAR(50),
        buyerName VARCHAR(255),
        farmerId VARCHAR(50),
        productId VARCHAR(50),
        productName VARCHAR(255),
        rating INT,
        comment TEXT,
        createdAt DATETIME NOT NULL
    );

    -- Complaints table
    CREATE TABLE IF NOT EXISTS complaints (
        id VARCHAR(50) PRIMARY KEY,
        orderId VARCHAR(50),
        userId VARCHAR(50),
        userName VARCHAR(255),
        targetId VARCHAR(50),
        targetName VARCHAR(255),
        subject VARCHAR(255),
        description TEXT,
        status VARCHAR(20) DEFAULT 'pending',
        createdAt DATETIME NOT NULL
    );

    -- Cart items table (for session-based cart)
    CREATE TABLE IF NOT EXISTS cart_items (
        id INTEGER PRIMARY KEY AUTO_INCREMENT,
        sessionId VARCHAR(255),
        productId VARCHAR(50) NOT NULL,
        name VARCHAR(255),
        price DECIMAL(10,2),
        unit VARCHAR(20),
        farmerId VARCHAR(50),
        farmerName VARCHAR(255),
        quantity INT,
        maxQuantity INT,
        image VARCHAR(500),
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- System reports table
    CREATE TABLE IF NOT EXISTS system_reports (
        id VARCHAR(50) PRIMARY KEY,
        type VARCHAR(50),
        reporterName VARCHAR(255),
        message TEXT,
        page VARCHAR(255),
        read BOOLEAN NOT NULL DEFAULT FALSE,
        createdAt DATETIME NOT NULL
    );
    ";

    $pdo->exec($sql);
    echo "Tables created successfully.\n";

    // Insert sample data
    echo "Inserting sample data...\n";

    // Hash passwords for sample users
    $adminPassword = password_hash('admin123', PASSWORD_DEFAULT);
    $farmerPassword = password_hash('farmer123', PASSWORD_DEFAULT);
    $buyerPassword = password_hash('buyer123', PASSWORD_DEFAULT);

    // Sample users
    $pdo->exec("
    INSERT IGNORE INTO users (id, role, name, email, password, verified, createdAt, phone, address, farmerDetails, buyerDetails) VALUES
    ('user_admin_1', 'admin', 'Juan dela Cruz', 'admin@agriaid.com', '$adminPassword', 1, '2026-01-15 08:00:00', '09171234567', 'Municipal Agricultural Office, Main St.', NULL, NULL),
    ('user_main_admin', 'superadmin', 'Main Admin', 'main.admin@agriaid.com', '$adminPassword', 1, '2026-02-17 12:00:00', '09112223333', 'System Administration Office', NULL, NULL),
    ('user_farmer_1', 'farmer', 'Maria Santos', 'maria@farmer.com', '$farmerPassword', 1, '2026-01-20 09:30:00', '09181234567', 'Barangay Poblacion', '{\"farmName\":\"Santos Farm\",\"farmSize\":\"5 hectares\",\"farmType\":\"Mixed Farming\",\"location\":\"Barangay Poblacion\",\"bankDetails\":\"BDO - 1234567890\"}', NULL),
    ('user_farmer_2', 'farmer', 'Pedro Reyes', 'pedro@farmer.com', '$farmerPassword', 1, '2026-01-22 10:00:00', '09191234567', 'Barangay San Jose', '{\"farmName\":\"Reyes Agri-Farm\",\"farmSize\":\"3 hectares\",\"farmType\":\"Vegetable Farming\",\"location\":\"Barangay San Jose\",\"bankDetails\":\"Landbank - 0987654321\"}', NULL),
    ('user_buyer_1', 'buyer', 'Carlos Mendoza', 'carlos@buyer.com', '$buyerPassword', 1, '2026-01-25 11:00:00', '09211234567', '123 Market Street, City', NULL, '{\"businessName\":\"Mendoza Trading\",\"businessType\":\"Wholesaler\",\"deliveryAddress\":\"123 Market Street, City\"}'),
    ('user_buyer_2', 'buyer', 'Linda Tan', 'linda@buyer.com', '$buyerPassword', 1, '2026-01-28 13:00:00', '09221234567', '456 Commerce Ave, City', NULL, '{\"businessName\":\"Fresh Market Co.\",\"businessType\":\"Retailer\",\"deliveryAddress\":\"456 Commerce Ave, City\"}');
    ");

    // Sample listings
    $pdo->exec("
    INSERT IGNORE INTO listings (id, farmerId, farmerName, category, name, description, price, unit, quantity, available, images, location, createdAt, views, status) VALUES
    ('listing_1', 'user_farmer_1', 'Maria Santos', 'vegetables', 'Fresh Tomatoes', 'Organic red tomatoes, freshly harvested. Perfect for salads and cooking.', 120, 'kg', 500, 1, '[]', 'Barangay Poblacion', '2026-01-25 10:00:00', 45, 'active'),
    ('listing_2', 'user_farmer_1', 'Maria Santos', 'vegetables', 'Green Lettuce', 'Fresh, crispy lettuce. Hydroponically grown.', 80, 'kg', 200, 1, '[]', 'Barangay Poblacion', '2026-01-26 09:00:00', 32, 'active'),
    ('listing_3', 'user_farmer_2', 'Pedro Reyes', 'vegetables', 'Organic Carrots', 'Sweet and crunchy organic carrots. Rich in vitamins.', 100, 'kg', 300, 1, '[]', 'Barangay San Jose', '2026-01-27 11:00:00', 28, 'active');
    ");

    echo "Sample data inserted successfully.\n";
    echo "Database setup completed!\n";

} catch (PDOException $e) {
    die("Database setup failed: " . $e->getMessage() . "\n");
}
?>