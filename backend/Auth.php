<?php
require_once 'vendor/autoload.php';
use \Firebase\JWT\JWT;
use \Firebase\JWT\Key;

class Auth {
    private static $db;

    public static function init() {
        self::$db = Database::getInstance();
    }

    public static function login() {
        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input || !isset($input['email']) || !isset($input['password'])) {
            http_response_code(400);
            return ['error' => 'Email and password are required'];
        }

        $email = trim($input['email']);
        $password = $input['password'];
        $remember = $input['remember'] ?? false;

        // Get user from database
        $user = self::$db->selectOne(
            "SELECT * FROM users WHERE email = ?",
            [$email]
        );

        if (!$user) {
            http_response_code(401);
            return ['error' => 'Invalid credentials'];
        }

        // Verify password
        if (!password_verify($password, $user['password'])) {
            http_response_code(401);
            return ['error' => 'Invalid credentials'];
        }

        // Check if verified (except for admin/superadmin)
        if (!in_array($user['role'], ['admin', 'superadmin']) && !$user['verified']) {
            http_response_code(403);
            return ['error' => 'Account pending verification'];
        }

        // Generate JWT token
        $token = self::generateToken($user, $remember);

        // Remove password from response
        unset($user['password']);

        return [
            'success' => true,
            'user' => $user,
            'token' => $token
        ];
    }

    public static function register() {
        $input = json_decode(file_get_contents('php://input'), true);

        if (!$input) {
            http_response_code(400);
            return ['error' => 'Invalid input'];
        }

        $required = ['role', 'name', 'email', 'password'];
        foreach ($required as $field) {
            if (!isset($input[$field]) || empty(trim($input[$field]))) {
                http_response_code(400);
                return ['error' => ucfirst($field) . ' is required'];
            }
        }

        $role = $input['role'];
        $name = trim($input['name']);
        $email = trim($input['email']);
        $password = $input['password'];

        // Validate role
        if (!in_array($role, ['farmer', 'buyer'])) {
            http_response_code(400);
            return ['error' => 'Invalid role'];
        }

        // Validate email
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            return ['error' => 'Invalid email format'];
        }

        // Check if email already exists
        $existing = self::$db->selectOne(
            "SELECT id FROM users WHERE email = ?",
            [$email]
        );

        if ($existing) {
            http_response_code(409);
            return ['error' => 'Email already registered'];
        }

        // Hash password
        $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

        // Prepare user data
        $userData = [
            'role' => $role,
            'name' => $name,
            'email' => $email,
            'password' => $hashedPassword,
            'verified' => 0,
            'createdAt' => date('Y-m-d H:i:s'),
            'phone' => $input['phone'] ?? null,
            'address' => $input['address'] ?? null,
            'avatar' => $input['avatar'] ?? null
        ];

        // Add role-specific data
        if ($role === 'farmer') {
            $userData['farmerDetails'] = json_encode($input['farmerDetails'] ?? []);
        } else {
            $userData['buyerDetails'] = json_encode($input['buyerDetails'] ?? []);
        }

        // Insert user
        $userId = self::$db->insert(
            "INSERT INTO users (role, name, email, password, verified, createdAt, phone, address, avatar, farmerDetails, buyerDetails)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            array_values($userData)
        );

        if ($userId) {
            // Get created user
            $user = self::$db->selectOne(
                "SELECT id, role, name, email, verified, createdAt, phone, address, avatar, farmerDetails, buyerDetails FROM users WHERE id = ?",
                [$userId]
            );

            return [
                'success' => true,
                'message' => 'Registration successful. Please wait for admin verification.',
                'user' => $user
            ];
        }

        http_response_code(500);
        return ['error' => 'Registration failed'];
    }

    public static function logout() {
        // In a stateless JWT system, logout is handled on the client side
        return ['success' => true, 'message' => 'Logged out successfully'];
    }

    public static function me() {
        $user = self::getCurrentUser();
        if (!$user) {
            http_response_code(401);
            return ['error' => 'Unauthorized'];
        }

        return ['success' => true, 'user' => $user];
    }

    public static function getCurrentUser() {
        $headers = getallheaders();
        $authHeader = $headers['Authorization'] ?? '';

        if (empty($authHeader) || !preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            return null;
        }

        $token = $matches[1];

        try {
            $decoded = JWT::decode($token, new Key(JWT_SECRET, 'HS256'));
            $userId = $decoded->user_id;

            $user = self::$db->selectOne(
                "SELECT id, role, name, email, verified, createdAt, phone, address, avatar, farmerDetails, buyerDetails FROM users WHERE id = ?",
                [$userId]
            );

            if ($user) {
                // Parse JSON fields
                $user['farmerDetails'] = json_decode($user['farmerDetails'] ?? '[]', true);
                $user['buyerDetails'] = json_decode($user['buyerDetails'] ?? '[]', true);
            }

            return $user;
        } catch (Exception $e) {
            return null;
        }
    }

    public static function requireAuth($roles = []) {
        $user = self::getCurrentUser();

        if (!$user) {
            http_response_code(401);
            echo json_encode(['error' => 'Unauthorized']);
            exit();
        }

        if (!empty($roles) && !in_array($user['role'], $roles)) {
            http_response_code(403);
            echo json_encode(['error' => 'Forbidden']);
            exit();
        }

        return $user;
    }

    private static function generateToken($user, $remember = false) {
        $issuedAt = time();
        $expiration = $issuedAt + ($remember ? 30 * 24 * 60 * 60 : 24 * 60 * 60); // 30 days or 1 day

        $payload = [
            'iss' => 'agriaid-backend',
            'aud' => 'agriaid-frontend',
            'iat' => $issuedAt,
            'exp' => $expiration,
            'user_id' => $user['id'],
            'role' => $user['role']
        ];

        return JWT::encode($payload, JWT_SECRET, 'HS256');
    }
}

// Initialize database connection
Auth::init();
?>