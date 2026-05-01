<?php
class User {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function getAll() {
        Auth::requireAuth(['admin', 'superadmin']);

        $users = self::$db->select("SELECT * FROM users ORDER BY createdAt DESC");

        // Parse JSON fields
        foreach ($users as &$user) {
            $user['farmerDetails'] = json_decode($user['farmerDetails'] ?? '[]', true);
            $user['buyerDetails'] = json_decode($user['buyerDetails'] ?? '[]', true);
            unset($user['password']); // Remove password from response
        }

        return ['success' => true, 'users' => $users];
    }

    public static function getById($id) {
        $currentUser = Auth::requireAuth();

        // Users can only view their own profile unless they're admin/superadmin
        if ($currentUser['role'] !== 'admin' && $currentUser['role'] !== 'superadmin' && $currentUser['id'] !== $id) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        $user = self::$db->selectOne(
            "SELECT * FROM users WHERE id = ?",
            [$id]
        );

        if (!$user) {
            http_response_code(404);
            return ['error' => 'User not found'];
        }

        // Parse JSON fields
        $user['farmerDetails'] = json_decode($user['farmerDetails'] ?? '[]', true);
        $user['buyerDetails'] = json_decode($user['buyerDetails'] ?? '[]', true);
        unset($user['password']); // Remove password from response

        return ['success' => true, 'user' => $user];
    }

    public static function update($id) {
        $currentUser = Auth::requireAuth();

        // Users can only update their own profile unless they're admin/superadmin
        if ($currentUser['role'] !== 'admin' && $currentUser['role'] !== 'superadmin' && $currentUser['id'] !== $id) {
            http_response_code(403);
            return ['error' => 'Forbidden'];
        }

        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        // Build update query
        $updateFields = [];
        $params = [];

        $allowedFields = ['name', 'phone', 'address', 'avatar', 'farmerDetails', 'buyerDetails'];

        foreach ($allowedFields as $field) {
            if (isset($input[$field])) {
                if (in_array($field, ['farmerDetails', 'buyerDetails'])) {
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
            "UPDATE users SET " . implode(', ', $updateFields) . " WHERE id = ?",
            $params
        );

        if ($result) {
            return self::getById($id);
        }

        http_response_code(500);
        return ['error' => 'Update failed'];
    }

    public static function delete($id) {
        Auth::requireAuth(['superadmin']);

        $result = self::$db->delete(
            "DELETE FROM users WHERE id = ?",
            [$id]
        );

        if ($result) {
            return ['success' => true, 'message' => 'User deleted successfully'];
        }

        http_response_code(404);
        return ['error' => 'User not found'];
    }

    public static function verify($id) {
        Auth::requireAuth(['admin', 'superadmin']);

        $result = self::$db->update(
            "UPDATE users SET verified = 1 WHERE id = ?",
            [$id]
        );

        if ($result) {
            return ['success' => true, 'message' => 'User verified successfully'];
        }

        http_response_code(404);
        return ['error' => 'User not found'];
    }
}

// Initialize database connection
User::init();
?>