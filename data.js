// ===========================
// AgriAid Sample Data Generator
// ===========================

// Initialize sample data on first load
function initializeSampleData() {
    // Check if data already exists
    const existingUsers = localStorage.getItem('agriaid_users');
    const existingListings = localStorage.getItem('agriaid_listings');

    if (!existingUsers) {
        createSampleUsers();
    } else {
        // If users exist, check if Main Admin is missing and add it
        const users = JSON.parse(existingUsers);
        const mainAdmin = users.find(u => u.email === 'main.admin@agriaid.com');

        if (!mainAdmin) {
            const newMainAdmin = {
                id: 'user_main_admin',
                role: 'superadmin',
                name: 'Main Admin',
                email: 'main.admin@agriaid.com',
                password: 'admin123',
                verified: true,
                createdAt: new Date().toISOString(),
                profile: {
                    phone: '09112223333',
                    address: 'System Administration Office',
                    avatar: ''
                }
            };
            users.push(newMainAdmin);
            localStorage.setItem('agriaid_users', JSON.stringify(users));
        } else if (mainAdmin.role !== 'superadmin') {
            // Force update role to superadmin if it was previously admin
            mainAdmin.role = 'superadmin';
            localStorage.setItem('agriaid_users', JSON.stringify(users));
        }
    }

    if (!existingListings) {
        createSampleListings();
        createSampleOrders();
        createSampleAnnouncements();
        createSampleMessages();
        createSampleReviews();
        createSampleComplaints();
    }
}

// Create sample users
function createSampleUsers() {
    const users = [
        // Admin user
        {
            id: 'user_admin_1',
            role: 'admin',
            name: 'Juan dela Cruz',
            email: 'admin@agriaid.com',
            password: 'admin123',
            verified: true,
            createdAt: '2026-01-15T08:00:00Z',
            profile: {
                phone: '09171234567',
                address: 'Municipal Agricultural Office, Main St.',
                avatar: ''
            }
        },
        // Main Admin user
        {
            id: 'user_main_admin',
            role: 'superadmin',
            name: 'Main Admin',
            email: 'main.admin@agriaid.com',
            password: 'admin123',
            verified: true,
            createdAt: '2026-02-17T12:00:00Z',
            profile: {
                phone: '09112223333',
                address: 'System Administration Office',
                avatar: ''
            }
        },
        // Buyer users
        {
            id: 'user_buyer_1',
            role: 'buyer',
            name: 'Carlos Mendoza',
            email: 'carlos@buyer.com',
            password: 'buyer123',
            verified: true,
            createdAt: '2026-01-25T11:00:00Z',
            profile: {
                phone: '09211234567',
                address: '123 Market Street, City',
                avatar: ''
            },
            buyerDetails: {
                businessName: 'Mendoza Trading',
                businessType: 'Wholesaler',
                deliveryAddress: '123 Market Street, City'
            }
        },
        {
            id: 'user_buyer_2',
            role: 'buyer',
            name: 'Linda Tan',
            email: 'linda@buyer.com',
            password: 'buyer123',
            verified: true,
            createdAt: '2026-01-28T13:00:00Z',
            profile: {
                phone: '09221234567',
                address: '456 Commerce Ave, City',
                avatar: ''
            },
            buyerDetails: {
                businessName: 'Fresh Market Co.',
                businessType: 'Retailer',
                deliveryAddress: '456 Commerce Ave, City'
            }
        },
        {
            id: 'user_buyer_3',
            role: 'buyer',
            name: 'Miguel Santos',
            email: 'miguel@buyer.com',
            password: 'buyer123',
            verified: false,
            createdAt: '2026-02-02T09:00:00Z',
            profile: {
                phone: '09231234567',
                address: '789 Trade Street, City',
                avatar: ''
            },
            buyerDetails: {
                businessName: 'Santos Restaurant Supply',
                businessType: 'Restaurant Supplier',
                deliveryAddress: '789 Trade Street, City'
            }
        }
    ];

    localStorage.setItem('agriaid_users', JSON.stringify(users));
}

// Create sample listings
function createSampleListings() {
    const listings = [
        {
            id: 'listing_1',
            farmerId: 'user_farmer_1',
            farmerName: 'Maria Santos',
            category: 'vegetables',
            name: 'Fresh Tomatoes',
            description: 'Organic red tomatoes, freshly harvested. Perfect for salads and cooking.',
            price: 120,
            unit: 'kg',
            quantity: 500,
            available: true,
            images: [],
            location: 'Barangay Poblacion',
            createdAt: '2026-01-25T10:00:00Z',
            views: 45,
            status: 'active'
        },
        {
            id: 'listing_2',
            farmerId: 'user_farmer_1',
            farmerName: 'Maria Santos',
            category: 'vegetables',
            name: 'Green Lettuce',
            description: 'Fresh, crispy lettuce. Hydroponically grown.',
            price: 80,
            unit: 'kg',
            quantity: 200,
            available: true,
            images: [],
            location: 'Barangay Poblacion',
            createdAt: '2026-01-26T09:00:00Z',
            views: 32,
            status: 'active'
        },
        {
            id: 'listing_3',
            farmerId: 'user_farmer_2',
            farmerName: 'Pedro Reyes',
            category: 'vegetables',
            name: 'Organic Carrots',
            description: 'Sweet and crunchy organic carrots. Rich in vitamins.',
            price: 100,
            unit: 'kg',
            quantity: 300,
            available: true,
            images: [],
            location: 'Barangay San Jose',
            createdAt: '2026-01-27T11:00:00Z',
            views: 28,
            status: 'active'
        },
        {
            id: 'listing_4',
            farmerId: 'user_farmer_2',
            farmerName: 'Pedro Reyes',
            category: 'vegetables',
            name: 'Fresh Eggplant',
            description: 'Purple eggplant, perfect for Filipino dishes.',
            price: 60,
            unit: 'kg',
            quantity: 150,
            available: true,
            images: [],
            location: 'Barangay San Jose',
            createdAt: '2026-01-28T08:30:00Z',
            views: 21,
            status: 'active'
        },
        {
            id: 'listing_5',
            farmerId: 'user_farmer_1',
            farmerName: 'Maria Santos',
            category: 'fruits',
            name: 'Sweet Mangoes',
            description: 'Carabao mangoes, sweet and juicy. Export quality.',
            price: 200,
            unit: 'kg',
            quantity: 400,
            available: true,
            images: [],
            location: 'Barangay Poblacion',
            createdAt: '2026-01-29T07:00:00Z',
            views: 56,
            status: 'active'
        },
        {
            id: 'listing_6',
            farmerId: 'user_farmer_2',
            farmerName: 'Pedro Reyes',
            category: 'grains',
            name: 'White Rice',
            description: 'Premium white rice, well-milled and clean.',
            price: 45,
            unit: 'kg',
            quantity: 1000,
            available: true,
            images: [],
            location: 'Barangay San Jose',
            createdAt: '2026-01-30T10:00:00Z',
            views: 67,
            status: 'active'
        }
    ];

    localStorage.setItem('agriaid_listings', JSON.stringify(listings));
}

// Create sample orders
function createSampleOrders() {
    const orders = [];

    localStorage.setItem('agriaid_orders', JSON.stringify(orders));
}

// Create sample announcements
function createSampleAnnouncements() {
    const announcements = [
        {
            id: 'announce_1',
            title: 'Weather Advisory: Heavy Rains Expected',
            type: 'weather',
            content: 'Heavy rains are expected in the next 3 days. Farmers are advised to secure their crops and livestock. Ensure proper drainage in your farms.',
            audience: 'farmers',
            createdAt: '2026-02-01T08:00:00Z',
            createdBy: 'Juan dela Cruz'
        },
        {
            id: 'announce_2',
            title: 'New Government Agricultural Program',
            type: 'programs',
            content: 'The Municipal Agricultural Office is launching a new subsidy program for organic farming. Interested farmers can apply at the MAO office starting February 15.',
            audience: 'all',
            createdAt: '2026-01-28T10:00:00Z',
            createdBy: 'Juan dela Cruz'
        },
        {
            id: 'announce_3',
            title: 'Market Price Update - Vegetables',
            type: 'prices',
            content: 'Current market prices: Tomatoes ₱100-130/kg, Lettuce ₱70-90/kg, Carrots ₱90-110/kg. Prices are stable this week.',
            audience: 'all',
            createdAt: '2026-01-30T07:00:00Z',
            createdBy: 'Juan dela Cruz'
        }
    ];

    localStorage.setItem('agriaid_announcements', JSON.stringify(announcements));
}

// Create sample messages
function createSampleMessages() {
    const messages = [
        {
            id: 'msg_1',
            senderId: 'user_buyer_1',
            receiverId: 'user_farmer_1',
            content: 'Hello! Is the stock for tomatoes still available?',
            timestamp: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
            read: true
        },
        {
            id: 'msg_2',
            senderId: 'user_farmer_1',
            receiverId: 'user_buyer_1',
            content: 'Yes, we have 500kg ready for harvest!',
            timestamp: new Date(Date.now() - 3000000).toISOString(), // 50 mins ago
            read: true
        }
    ];
    localStorage.setItem('agriaid_messages', JSON.stringify(messages));
}

// Create sample reviews
function createSampleReviews() {
    const reviews = [
        {
            id: 'rev_1',
            orderId: 'order_1',
            buyerId: 'user_buyer_1',
            buyerName: 'Carlos Mendoza',
            farmerId: 'user_farmer_1',
            farmerName: 'Maria Santos',
            productId: 'listing_1',
            productName: 'Fresh Tomatoes',
            rating: 5,
            comment: 'Excellent quality tomatoes! Very fresh and well-packed.',
            createdAt: '2026-01-31T10:00:00Z'
        }
    ];
    localStorage.setItem('agriaid_reviews', JSON.stringify(reviews));
}

// Create sample complaints
function createSampleComplaints() {
    const complaints = [
        {
            id: 'CMP_1',
            orderId: 'order_1',
            userId: 'user_buyer_1',
            userName: 'Carlos Mendoza',
            targetId: 'user_farmer_1',
            targetName: 'Maria Santos',
            subject: 'Late Delivery',
            description: 'The delivery was 2 hours late than agreed.',
            status: 'pending',
            createdAt: '2026-02-01T10:00:00Z'
        }
    ];
    localStorage.setItem('agriaid_complaints', JSON.stringify(complaints));
}

// Call initialization
if (typeof window !== 'undefined') {
    // Auto-initialize if script is loaded in browser
    document.addEventListener('DOMContentLoaded', () => {
        // Clear old sample data to use new data structure
        const existingUsers = localStorage.getItem('agriaid_users');
        if (existingUsers) {
            const users = JSON.parse(existingUsers);
            // Remove old sample farmer accounts
            const filteredUsers = users.filter(u => !['user_farmer_1', 'user_farmer_2', 'user_farmer_3'].includes(u.id));
            if (filteredUsers.length !== users.length) {
                localStorage.setItem('agriaid_users', JSON.stringify(filteredUsers));
            }
        }
        
        const existingOrders = localStorage.getItem('agriaid_orders');
        if (existingOrders) {
            const orders = JSON.parse(existingOrders);
            // If orders contain old sample farmer IDs, clear them
            if (orders.some(o => ['user_farmer_1', 'user_farmer_2', 'user_farmer_3'].includes(o.farmerId))) {
                localStorage.removeItem('agriaid_orders');
            }
        }
        
        // Initialize sample data
        initializeSampleData();
        localStorage.setItem('agriaid_initialized', 'true');
    });
}

// Export for manual initialization
window.AgriAidData = {
    initializeSampleData,
    createSampleUsers,
    createSampleListings,
    createSampleOrders,
    createSampleAnnouncements,
    createSampleMessages,
    createSampleReviews,
    createSampleComplaints
};
