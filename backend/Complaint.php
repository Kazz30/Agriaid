<?php
class Complaint {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $currentUser = Auth::requireAuth();
        $filters = $_GET;

        $sql = "SELECT * FROM complaints WHERE 1=1";
        $params = [];

        // Role-based filtering
        if ($currentUser['role'] === 'farmer') {
            $sql .= " AND targetId = ?";
            $params[] = $currentUser['id'];
        } elseif ($currentUser['role'] === 'buyer') {
            $sql .= " AND userId = ?";
            $params[] = $currentUser['id'];
        }
        // Admin/superadmin can see all complaints

        // Apply filters
        if (isset($filters['status']) && $filters['status'] !== 'all') {
            $sql .= " AND status = ?";
            $params[] = $filters['status'];
        }

        $sql .= " ORDER BY createdAt DESC";

        $complaints = self::$db->select($sql, $params);

        return ['success' => true, 'complaints' => $complaints];
    }

    public static function create() {
        $currentUser = Auth::requireAuth(['buyer']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $required = ['orderId', 'targetId', 'subject', 'description'];
        foreach ($required as $field) {
            if (!isset($input[$field]) || empty(trim($input[$field]))) {
                http_response_code(400);
                return ['error' => ucfirst($field) . ' is required'];
            }
        }

        $orderId = $input['orderId'];
        $targetId = $input['targetId'];
        $subject = trim($input['subject']);
        $description = trim($input['description']);

        // Verify order ownership
        $order = self::$db->selectOne(
            "SELECT * FROM orders WHERE id = ? AND buyerId = ?",
            [$orderId, $currentUser['id']]
        );

        if (!$order) {
            http_response_code(400);
            return ['error' => 'Invalid order'];
        }

        // Verify target is the farmer from the order
        if ($order['farmerId'] !== $targetId) {
            http_response_code(400);
            return ['error' => 'Invalid target'];
        }

        // Get target details
        $target = self::$db->selectOne(
            "SELECT name FROM users WHERE id = ?",
            [$targetId]
        );

        if (!$target) {
            http_response_code(404);
            return ['error' => 'Target not found'];
        }

        $complaintData = [
            'id' => 'CMP_' . time() . '_' . rand(1000, 9999),
            'orderId' => $orderId,
            'userId' => $currentUser['id'],
            'userName' => $currentUser['name'],
            'targetId' => $targetId,
            'targetName' => $target['name'],
            'subject' => $subject,
            'description' => $description,
            'status' => 'pending',
            'createdAt' => date('Y-m-d H:i:s')
        ];

        $result = self::$db->insert(
            "INSERT INTO complaints (id, orderId, userId, userName, targetId, targetName, subject, description, status, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            array_values($complaintData)
        );

        if ($result) {
            return ['success' => true, 'complaint' => $complaintData];
        }

        http_response_code(500);
        return ['error' => 'Failed to create complaint'];
    }

    public static function update($id) {
        Auth::requireAuth(['admin', 'superadmin']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input || !isset($input['status'])) {
            http_response_code(400);
            return ['error' => 'Status is required'];
        }

        $status = $input['status'];

        // Validate status
        $validStatuses = ['pending', 'investigating', 'resolved', 'dismissed'];
        if (!in_array($status, $validStatuses)) {
            http_response_code(400);
            return ['error' => 'Invalid status'];
        }

        $result = self::$db->update(
            "UPDATE complaints SET status = ? WHERE id = ?",
            [$status, $id]
        );

        if ($result) {
            $complaint = self::$db->selectOne(
                "SELECT * FROM complaints WHERE id = ?",
                [$id]
            );
            return ['success' => true, 'complaint' => $complaint];
        }

        http_response_code(404);
        return ['error' => 'Complaint not found'];
    }
}

// Initialize database connection
Complaint::init();
?>