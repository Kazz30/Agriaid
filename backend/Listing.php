<?php
class Listing {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $filters = $_GET;

        $sql = "SELECT * FROM listings WHERE 1=1";
        $params = [];

        // Apply filters
        if (isset($filters['category']) && $filters['category'] !== 'all') {
            $sql .= " AND category = ?";
            $params[] = $filters['category'];
        }

        if (isset($filters['farmerId'])) {
            $sql .= " AND farmerId = ?";
            $params[] = $filters['farmerId'];
        }

        if (isset($filters['available'])) {
            $sql .= " AND available = ?";
            $params[] = $filters['available'] ? 1 : 0;
        }

        if (isset($filters['search'])) {
            $sql .= " AND (name LIKE ? OR description LIKE ?)";
            $params[] = '%' . $filters['search'] . '%';
            $params[] = '%' . $filters['search'] . '%';
        }

        $sql .= " ORDER BY createdAt DESC";

        $listings = self::$db->select($sql, $params);

        // Parse images JSON
        foreach ($listings as &$listing) {
            $listing['images'] = json_decode($listing['images'] ?? '[]', true);
        }

        return ['success' => true, 'listings' => $listings];
    }

    public static function getById($id) {
        $listing = self::$db->selectOne(
            "SELECT * FROM listings WHERE id = ?",
            [$id]
        );

        if (!$listing) {
            http_response_code(404);
            return ['error' => 'Listing not found'];
        }

        // Parse images JSON
        $listing['images'] = json_decode($listing['images'] ?? '[]', true);

        // Increment view count
        self::$db->update(
            "UPDATE listings SET views = views + 1 WHERE id = ?",
            [$id]
        );

        return ['success' => true, 'listing' => $listing];
    }

    public static function create() {
        $currentUser = Auth::requireAuth(['farmer']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $required = ['name', 'description', 'price', 'unit', 'quantity', 'category'];
        foreach ($required as $field) {
            if (!isset($input[$field]) || empty(trim($input[$field]))) {
                http_response_code(400);
                return ['error' => ucfirst($field) . ' is required'];
            }
        }

        // Get farmer details
        $farmer = self::$db->selectOne(
            "SELECT name FROM users WHERE id = ?",
            [$currentUser['id']]
        );

        if (!$farmer) {
            http_response_code(400);
            return ['error' => 'Farmer not found'];
        }

        $listingData = [
            'id' => 'listing_' . time() . '_' . rand(1000, 9999),
            'farmerId' => $currentUser['id'],
            'farmerName' => $farmer['name'],
            'category' => $input['category'],
            'name' => trim($input['name']),
            'description' => trim($input['description']),
            'price' => floatval($input['price']),
            'unit' => $input['unit'],
            'quantity' => intval($input['quantity']),
            'available' => 1,
            'images' => json_encode($input['images'] ?? []),
            'location' => $input['location'] ?? '',
            'createdAt' => date('Y-m-d H:i:s'),
            'views' => 0,
            'status' => 'active'
        ];

        $result = self::$db->insert(
            "INSERT INTO listings (id, farmerId, farmerName, category, name, description, price, unit, quantity, available, images, location, createdAt, views, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            array_values($listingData)
        );

        if ($result) {
            return self::getById($listingData['id']);
        }

        http_response_code(500);
        return ['error' => 'Failed to create listing'];
    }

    public static function update($id) {
        $currentUser = Auth::requireAuth(['farmer', 'admin', 'superadmin']);

        // Check ownership (farmers can only update their own listings)
        if ($currentUser['role'] === 'farmer') {
            $listing = self::$db->selectOne(
                "SELECT farmerId FROM listings WHERE id = ?",
                [$id]
            );

            if (!$listing || $listing['farmerId'] !== $currentUser['id']) {
                http_response_code(403);
                return ['error' => 'Forbidden'];
            }
        }

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        // Build update query
        $updateFields = [];
        $params = [];

        $allowedFields = ['name', 'description', 'price', 'unit', 'quantity', 'category', 'available', 'images', 'location', 'status'];

        foreach ($allowedFields as $field) {
            if (isset($input[$field])) {
                if ($field === 'images') {
                    $updateFields[] = $field . ' = ?';
                    $params[] = json_encode($input[$field]);
                } else {
                    $updateFields[] = $field . ' = ?';
                    $params[] = $input[$field];
                }
            }
        }

        if (empty($updateFields)) {
            http_response_code(400);
            return ['error' => 'No fields to update'];
        }

        $params[] = $id;

        $result = self::$db->update(
            "UPDATE listings SET " . implode(', ', $updateFields) . " WHERE id = ?",
            $params
        );

        if ($result) {
            return self::getById($id);
        }

        http_response_code(404);
        return ['error' => 'Listing not found'];
    }

    public static function delete($id) {
        $currentUser = Auth::requireAuth(['farmer', 'admin', 'superadmin']);

        // Check ownership (farmers can only delete their own listings)
        if ($currentUser['role'] === 'farmer') {
            $listing = self::$db->selectOne(
                "SELECT farmerId FROM listings WHERE id = ?",
                [$id]
            );

            if (!$listing || $listing['farmerId'] !== $currentUser['id']) {
                http_response_code(403);
                return ['error' => 'Forbidden'];
            }
        }

        $result = self::$db->delete(
            "DELETE FROM listings WHERE id = ?",
            [$id]
        );

        if ($result) {
            return ['success' => true, 'message' => 'Listing deleted successfully'];
        }

        http_response_code(404);
        return ['error' => 'Listing not found'];
    }
}

// Initialize database connection
Listing::init();
?>