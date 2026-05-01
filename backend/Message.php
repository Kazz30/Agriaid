<?php
class Message {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $currentUser = Auth::requireAuth();
        $filters = $_GET;

        $sql = "SELECT * FROM messages WHERE (senderId = ? OR receiverId = ?)";
        $params = [$currentUser['id'], $currentUser['id']];

        // Apply filters
        if (isset($filters['with'])) {
            $sql .= " AND (senderId = ? OR receiverId = ?)";
            $params[] = $filters['with'];
            $params[] = $filters['with'];
        }

        $sql .= " ORDER BY timestamp DESC";

        $messages = self::$db->select($sql, $params);

        return ['success' => true, 'messages' => $messages];
    }

    public static function create() {
        $currentUser = Auth::requireAuth();

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input || !isset($input['receiverId']) || !isset($input['content'])) {
            http_response_code(400);
            return ['error' => 'Receiver and content are required'];
        }

        $receiverId = $input['receiverId'];
        $content = trim($input['content']);

        if (empty($content)) {
            http_response_code(400);
            return ['error' => 'Message content cannot be empty'];
        }

        // Verify receiver exists
        $receiver = self::$db->selectOne(
            "SELECT id FROM users WHERE id = ?",
            [$receiverId]
        );

        if (!$receiver) {
            http_response_code(404);
            return ['error' => 'Receiver not found'];
        }

        $messageData = [
            'id' => 'msg_' . time() . '_' . rand(1000, 9999),
            'senderId' => $currentUser['id'],
            'receiverId' => $receiverId,
            'content' => $content,
            'timestamp' => date('Y-m-d H:i:s'),
            'read' => 0
        ];

        $result = self::$db->insert(
            "INSERT INTO messages (id, senderId, receiverId, content, timestamp, read)
             VALUES (?, ?, ?, ?, ?, ?)",
            array_values($messageData)
        );

        if ($result) {
            return ['success' => true, 'message' => $messageData];
        }

        http_response_code(500);
        return ['error' => 'Failed to send message'];
    }

    public static function markAsRead($id) {
        $currentUser = Auth::requireAuth();

        // Verify ownership
        $message = self::$db->selectOne(
            "SELECT * FROM messages WHERE id = ?",
            [$id]
        );

        if (!$message) {
            http_response_code(404);
            return ['error' => 'Message not found'];
        }

        if ($message['receiverId'] !== $currentUser['id']) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        $result = self::$db->update(
            "UPDATE messages SET read = 1 WHERE id = ?",
            [$id]
        );

        if ($result) {
            return ['success' => true, 'message' => 'Message marked as read'];
        }

        http_response_code(500);
        return ['error' => 'Failed to update message'];
    }
}

// Initialize database connection
Message::init();
?>