<?php
class Review {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $filters = $_GET;

        $sql = "SELECT * FROM reviews WHERE 1=1";
        $params = [];

        // Apply filters
        if (isset($filters['farmerId'])) {
            $sql .= " AND farmerId = ?";
            $params[] = $filters['farmerId'];
        }

        if (isset($filters['productId'])) {
            $sql .= " AND productId = ?";
            $params[] = $filters['productId'];
        }

        $sql .= " ORDER BY createdAt DESC";

        $reviews = self::$db->select($sql, $params);

        return ['success' => true, 'reviews' => $reviews];
    }

    public static function create() {
        $currentUser = Auth::requireAuth(['buyer']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $required = ['orderId', 'productId', 'rating', 'comment'];
        foreach ($required as $field) {
            if (!isset($input[$field])) {
                http_response_code(400);
                return ['error' => ucfirst($field) . ' is required'];
            }
        }

        $orderId = $input['orderId'];
        $productId = $input['productId'];
        $rating = intval($input['rating']);
        $comment = trim($input['comment']);

        // Validate rating
        if ($rating < 1 || $rating > 5) {
            http_response_code(400);
            return ['error' => 'Rating must be between 1 and 5'];
        }

        // Verify order ownership and completion
        $order = self::$db->selectOne(
            "SELECT * FROM orders WHERE id = ? AND buyerId = ? AND status = 'completed'",
            [$orderId, $currentUser['id']]
        );

        if (!$order) {
            http_response_code(400);
            return ['error' => 'Invalid order or order not completed'];
        }

        // Check if review already exists
        $existing = self::$db->selectOne(
            "SELECT id FROM reviews WHERE orderId = ? AND productId = ?",
            [$orderId, $productId]
        );

        if ($existing) {
            http_response_code(409);
            return ['error' => 'Review already exists for this order item'];
        }

        // Get product details
        $product = self::$db->selectOne(
            "SELECT name FROM listings WHERE id = ?",
            [$productId]
        );

        if (!$product) {
            http_response_code(404);
            return ['error' => 'Product not found'];
        }

        $reviewData = [
            'id' => 'rev_' . time() . '_' . rand(1000, 9999),
            'orderId' => $orderId,
            'buyerId' => $currentUser['id'],
            'buyerName' => $currentUser['name'],
            'farmerId' => $order['farmerId'],
            'productId' => $productId,
            'productName' => $product['name'],
            'rating' => $rating,
            'comment' => $comment,
            'createdAt' => date('Y-m-d H:i:s')
        ];

        $result = self::$db->insert(
            "INSERT INTO reviews (id, orderId, buyerId, buyerName, farmerId, productId, productName, rating, comment, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            array_values($reviewData)
        );

        if ($result) {
            return ['success' => true, 'review' => $reviewData];
        }

        http_response_code(500);
        return ['error' => 'Failed to create review'];
    }
}

// Initialize database connection
Review::init();
?>