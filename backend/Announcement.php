<?php
class Announcement {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        $currentUser = Auth::requireAuth();
        $filters = $_GET;

        $sql = "SELECT * FROM announcements WHERE 1=1";
        $params = [];

        // Filter by audience
        if (isset($filters['audience'])) {
            if ($filters['audience'] === 'farmers' && $currentUser['role'] !== 'farmer') {
                $sql .= " AND audience IN ('all', ?)";
                $params[] = $currentUser['role'];
            } elseif ($filters['audience'] === 'buyers' && $currentUser['role'] !== 'buyer') {
                $sql .= " AND audience IN ('all', ?)";
                $params[] = $currentUser['role'];
            } else {
                $sql .= " AND audience IN ('all', ?)";
                $params[] = $filters['audience'];
            }
        } else {
            // Default: show announcements for current user's role or 'all'
            $sql .= " AND (audience = 'all' OR audience = ?)";
            $params[] = $currentUser['role'];
        }

        $sql .= " ORDER BY createdAt DESC";

        $announcements = self::$db->select($sql, $params);

        return ['success' => true, 'announcements' => $announcements];
    }

    public static function create() {
        Auth::requireAuth(['admin', 'superadmin']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $required = ['title', 'content', 'audience'];
        foreach ($required as $field) {
            if (!isset($input[$field]) || empty(trim($input[$field]))) {
                http_response_code(400);
                return ['error' => ucfirst($field) . ' is required'];
            }
        }

        $currentUser = Auth::getCurrentUser();

        $announcementData = [
            'id' => 'announce_' . time() . '_' . rand(1000, 9999),
            'title' => trim($input['title']),
            'type' => $input['type'] ?? 'general',
            'content' => trim($input['content']),
            'audience' => $input['audience'],
            'createdAt' => date('Y-m-d H:i:s'),
            'createdBy' => $currentUser['name']
        ];

        $result = self::$db->insert(
            "INSERT INTO announcements (id, title, type, content, audience, createdAt, createdBy)
             VALUES (?, ?, ?, ?, ?, ?, ?)",
            array_values($announcementData)
        );

        if ($result) {
            return ['success' => true, 'announcement' => $announcementData];
        }

        http_response_code(500);
        return ['error' => 'Failed to create announcement'];
    }

    public static function update($id) {
        Auth::requireAuth(['admin', 'superadmin']);

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        // Build update query
        $updateFields = [];
        $params = [];

        $allowedFields = ['title', 'type', 'content', 'audience'];

        foreach ($allowedFields as $field) {
            if (isset($input[$field])) {
                $updateFields[] = $field . ' = ?';
                $params[] = trim($input[$field]);
            }
        }

        if (empty($updateFields)) {
            http_response_code(400);
            return ['error' => 'No fields to update'];
        }

        $params[] = $id;

        $result = self::$db->update(
            "UPDATE announcements SET " . implode(', ', $updateFields) . " WHERE id = ?",
            $params
        );

        if ($result) {
            $announcement = self::$db->selectOne(
                "SELECT * FROM announcements WHERE id = ?",
                [$id]
            );
            return ['success' => true, 'announcement' => $announcement];
        }

        http_response_code(404);
        return ['error' => 'Announcement not found'];
    }

    public static function delete($id) {
        Auth::requireAuth(['admin', 'superadmin']);

        $result = self::$db->delete(
            "DELETE FROM announcements WHERE id = ?",
            [$id]
        );

        if ($result) {
            return ['success' => true, 'message' => 'Announcement deleted successfully'];
        }

        http_response_code(404);
        return ['error' => 'Announcement not found'];
    }
}

// Initialize database connection
Announcement::init();
?>