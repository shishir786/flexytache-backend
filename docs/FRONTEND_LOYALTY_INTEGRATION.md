# Frontend Integration Guide - Loyalty System

## 🎯 **Perfect UI/UX Flow**

### **Step 1: Show User's Loyalty Progress**

```javascript
// API 1: Get loyalty progress and available coupons
const getLoyaltyData = async () => {
  const response = await fetch('/api/v1/loyalty/progress', {
    credentials: 'include'
  });
  return response.json();
};

// Example response:
{
  "progress": {
    "totalBookingsCompleted": 3,
    "bookingsTowardNextCoupon": 3,
    "requiredBookings": 5,
    "progressPercentage": 60
  },
  "activeCoupons": [...],
  "statistics": {
    "totalPointsEarned": 30,
    "totalCouponsGenerated": 1
  }
}
```

### **Step 2: Show Available Coupons with Activate Buttons**

```javascript
// API 2: Get coupon history
const getCoupons = async () => {
  const response = await fetch('/api/v1/loyalty/coupons/history', {
    credentials: 'include'
  });
  return response.json();
};

// Example response:
{
  "coupons": [
    {
      "id": "68e6f61cfa58cb05e1978495",           // ← Use this ID for activation
      "code": "LOYALTYT121F4EE2DW2",              // ← Display this code to user
      "title": "Loyalty Discount Coupon",
      "discountValue": 10,
      "isActivated": false,                       // ← Show "Activate" button if false
      "isUsed": false,
      "expiresAt": "2025-10-15T23:39:08.262Z"
    }
  ]
}
```

### **Step 3: Handle Coupon Activation (Simplified - No Booking ID)**

```javascript
// API 3: Activate coupon using ID only
const activateCoupon = async (couponId) => {
  const response = await fetch("/api/v1/loyalty/coupons/activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ couponId }), // ← Just the coupon ID!
  });
  return response.json();
};

// Example usage with proper error handling:
const handleActivate = async (couponId) => {
  try {
    const result = await activateCoupon(couponId);

    if (result.success) {
      showSuccess(
        `Coupon activated! ${result.data.discountValue}% discount will apply to your next booking.`
      );
      refreshCouponList(); // Refresh to show activated status
    }
  } catch (error) {
    // Handle different error cases
    if (error.message.includes("already activated")) {
      showInfo("This coupon is already activated and ready to use!");
    } else if (error.message.includes("expired")) {
      showError("This coupon has expired.");
    } else if (error.message.includes("already have an active coupon")) {
      showWarning(
        "You already have an active coupon. Use it first or wait for it to expire."
      );
    } else {
      showError("Failed to activate coupon. Please try again.");
    }
  }
};
```

---

## 🎨 **Sample React Components**

### **Coupon Card Component**

```jsx
const CouponCard = ({ coupon, onActivate }) => {
  const isExpired = new Date(coupon.expiresAt) < new Date();
  const canActivate = !coupon.isActivated && !coupon.isUsed && !isExpired;

  return (
    <div className="coupon-card">
      <h3>{coupon.title}</h3>
      <div className="coupon-code">{coupon.code}</div>
      <div className="discount">{coupon.discountValue}% OFF</div>
      <div className="expires">
        Expires: {new Date(coupon.expiresAt).toLocaleDateString()}
      </div>

      {canActivate && (
        <button onClick={() => onActivate(coupon.id)} className="activate-btn">
          Activate for Next Booking
        </button>
      )}

      {coupon.isActivated && !coupon.isUsed && (
        <span className="status activated">✅ Activated - Ready to Use</span>
      )}

      {coupon.isUsed && <span className="status used">Used</span>}

      {isExpired && <span className="status expired">Expired</span>}
    </div>
  );
};
```

### **Loyalty Dashboard Component**

```jsx
const LoyaltyDashboard = () => {
  const [loyaltyData, setLoyaltyData] = useState(null);
  const [coupons, setCoupons] = useState([]);

  useEffect(() => {
    loadLoyaltyData();
    loadCoupons();
  }, []);

  const loadLoyaltyData = async () => {
    const data = await getLoyaltyData();
    setLoyaltyData(data.data);
  };

  const loadCoupons = async () => {
    const data = await getCoupons();
    setCoupons(data.data.coupons);
  };

  const handleActivateCoupon = async (couponId) => {
    try {
      const result = await activateCoupon(couponId);
      if (result.success) {
        alert(
          `Coupon activated for next booking! ${result.data.discountValue}% discount ready to use`
        );
        loadCoupons(); // Refresh coupon list
      }
    } catch (error) {
      if (error.message.includes("already have an active coupon")) {
        alert(
          "You already have an active coupon. Use it first before activating another."
        );
      } else {
        alert("Failed to activate coupon");
      }
    }
  };

  return (
    <div className="loyalty-dashboard">
      {/* Progress Section */}
      <div className="progress-section">
        <h2>Loyalty Progress</h2>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${loyaltyData?.progress.progressPercentage}%` }}
          />
        </div>
        <p>
          {loyaltyData?.progress.bookingsTowardNextCoupon} /{" "}
          {loyaltyData?.progress.requiredBookings} bookings
        </p>
        <p>Points: {loyaltyData?.statistics.totalPointsEarned}</p>
      </div>

      {/* Coupons Section */}
      <div className="coupons-section">
        <h2>Your Coupons</h2>
        {coupons.map((coupon) => (
          <CouponCard
            key={coupon.id}
            coupon={coupon}
            onActivate={handleActivateCoupon}
          />
        ))}
      </div>
    </div>
  );
};
```

---

## ✅ **Updated API Summary**

### **1. Get Progress & Coupons**

```bash
GET /api/v1/loyalty/progress
GET /api/v1/loyalty/coupons/history
```

**Body:** None

### **2. Activate Coupon** (Updated! 🎉)

```bash
POST /api/v1/loyalty/coupons/activate
```

**Body:**

```json
{
  "couponId": "68e6f61cfa58cb05e1978495", // ← Much better than coupon code!
  "bookingId": "68e6f09f006bae0bbadc331f"
}
```

---

## 🚀 **Benefits of ID-Based Activation:**

✅ **Better Security**: IDs are harder to guess than codes
✅ **Simpler Frontend**: No need to handle coupon code input
✅ **Better UX**: Just click "Activate" button on coupon card
✅ **Unique References**: IDs are guaranteed unique
✅ **Cleaner Code**: Direct reference from coupon list to activation

**Your loyalty system is now perfectly designed for a smooth frontend integration!** 🎉

// Much simpler activation!
const handleActivate = async (couponId) => {
const result = await fetch('/api/v1/loyalty/coupons/activate', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
credentials: 'include',
body: JSON.stringify({ couponId }) // ← Just the ID!
});

if (result.success) {
showSuccess("Coupon activated! Will apply to your next booking.");
}
};
