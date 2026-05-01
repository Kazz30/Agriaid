<?php
class Order {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $currentUser = Auth::requireAuth();
        $filters = $_GET;

        $sql = "SELECT * FROM orders WHERE 1=1";
        $params = [];

        // Role-based filtering
        if ($currentUser['role'] === 'farmer') {
            $sql .= " AND farmerId = ?";
            $params[] = $currentUser['id'];
        } elseif ($currentUser['role'] === 'buyer') {
            $sql .= " AND buyerId = ?";
            $params[] = $currentUser['id'];
        }
        // Admin/superadmin can see all orders

        // Apply filters
        if (isset($filters['status']) && $filters['status'] !== 'all') {
            $sql .= " AND status = ?";
            $params[] = $filters['status'];
        }

        $sql .= " ORDER BY createdAt DESC";

        $orders = self::$db->select($sql, $params);

        // Get order items for each order
        foreach ($orders as &$order) {
            $order['items'] = self::getOrderItems($order['id']);
        }

        return ['success' => true, 'orders' => $orders];
    }

    public static function getById($id) {
        $currentUser = Auth::requireAuth();

        $order = self::$db->selectOne(
            "SELECT * FROM orders WHERE id = ?",
            [$id]
        );

        if (!$order) {
            http_response_code(404);
            return ['error' => 'Order not found'];
        }

        // Check permissions
        if ($currentUser['role'] === 'farmer' && $order['farmerId'] !== $currentUser['id']) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        if ($currentUser['role'] === 'buyer' && $order['buyerId'] !== $currentUser['id']) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        // Get order items
        $order['items'] = self::getOrderItems($id);

        return ['success' => true, 'order' => $order];
    }

    public static function create() {
        $currentUser = Auth::requireAuth(['buyer']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input || !isset($input['items']) || empty($input['items'])) {
            http_response_code(400);
            return ['error' => 'Order items are required'];
        }

        $items = $input['items'];
        $total = 0;
        $farmerId = null;
        $farmerName = null;

        // Validate items and calculate total
        foreach ($items as &$item) {
            $listing = self::$db->selectOne(
                "SELECT * FROM listings WHERE id = ? AND available = 1",
                [$item['listingId']]
            );

            if (!$listing) {
                http_response_code(400);
                return ['error' => 'Invalid or unavailable listing: ' . $item['listingId']];
            }

            if ($item['quantity'] > $listing['quantity']) {
                http_response_code(400);
                return ['error' => 'Insufficient stock for: ' . $listing['name']];
            }

            // Check farmer consistency (all items should be from same farmer)
            if ($farmerId === null) {
                $farmerId = $listing['farmerId'];
                $farmerName = $listing['farmerName'];
            } elseif ($farmerId !== $listing['farmerId']) {
                http_response_code(400);
                return ['error' => 'All items must be from the same farmer'];
            }

            $item['price'] = $listing['price'];
            $item['unit'] = $listing['unit'];
            $item['name'] = $listing['name'];
            $total += $item['quantity'] * $listing['price'];
        }

        // Get buyer details
        $buyer = self::$db->selectOne(
            "SELECT name FROM users WHERE id = ?",
            [$currentUser['id']]
        );

        if (!$buyer) {
            http_response_code(400);
            return ['error' => 'Buyer not found'];
        }

        // Start transaction
        self::$db->beginTransaction();

        try {
            $orderData = [
                'id' => 'order_' . time() . '_' . rand(1000, 9999),
                'buyerId' => $currentUser['id'],
                'buyerName' => $buyer['name'],
                'farmerId' => $farmerId,
                'farmerName' => $farmerName,
                'total' => $total,
                'status' => 'pending',
                'createdAt' => date('Y-m-d H:i:s'),
                'updatedAt' => date('Y-m-d H:i:s')
            ];

            // Insert order
            self::$db->insert(
                "INSERT INTO orders (id, buyerId, buyerName, farmerId, farmerName, total, status, createdAt, updatedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                array_values($orderData)
            );

            // Insert order items
            foreach ($items as $item) {
                self::$db->insert(
                    "INSERT INTO order_items (orderId, listingId, name, quantity, price, unit)
                     VALUES (?, ?, ?, ?, ?, ?)",
                    [$orderData['id'], $item['listingId'], $item['name'], $item['quantity'], $item['price'], $item['unit']]
                );

                // Update listing quantity
                self::$db->update(
                    "UPDATE listings SET quantity = quantity - ? WHERE id = ?",
                    [$item['quantity'], $item['listingId']]
                );
            }

            self::$db->commit();

            return self::getById($orderData['id']);

        } catch (Exception $e) {
            self::$db->rollback();
            http_response_code(500);
            return ['error' => 'Failed to create order: ' . $e->getMessage()];
        }
    }

    public static function update($id) {
        $currentUser = Auth::requireAuth();

        // Only farmers and admins can update orders
        if (!in_array($currentUser['role'], ['farmer', 'admin', 'superadmin'])) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        $order = self::$db->selectOne(
            "SELECT * FROM orders WHERE id = ?",
            [$id]
        );

        if (!$order) {
            http_response_code(404);
            return ['error' => 'Order not found'];
        }

        // Check ownership for farmers
        if ($currentUser['role'] === 'farmer' && $order['farmerId'] !== $currentUser['id']) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $updateFields = [];
        $params = [];

        if (isset($input['status'])) {
            $updateFields[] = 'status = ?';
            $params[] = $input['status'];
        }

        if (empty($updateFields)) {
            http_response_code(400);
            return ['error' => 'No fields to update'];
        }

        $params[] = date('Y-m-d H:i:s'); // updatedAt
        $params[] = $id;

        $result = self::$db->update(
            "UPDATE orders SET " . implode(', ', $updateFields) . ", updatedAt = ? WHERE id = ?",
            $params
        );

        if ($result) {
            return self::getById($id);
        }

        http_response_code(500);
        return ['error' => 'Update failed'];
    }

    public static function updateStatus($id) {
        return self::update($id);
    }

    private static function getOrderItems($orderId) {
        return self::$db->select(
            "SELECT * FROM order_items WHERE orderId = ?",
            [$orderId]
        );
    }
}

// Initialize database connection
Order::init();
?>