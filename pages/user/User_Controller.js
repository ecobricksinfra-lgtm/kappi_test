const jwt     = require("jsonwebtoken");
const UserService = require("./User_Service");

exports.createUser = async (req, res) => {
  try {
    const { phone, user_name, email, membership_type, wallet_balance } = req.body;

    if (!phone) {
      return res.status(400).json({ message: "Phone number is required" });
    }

    const user = await UserService.createUser({
      phone,
      user_name:       user_name       || "",
      email:           email           || null,
      membership_type: membership_type || "Standard",
      wallet_balance:  wallet_balance  || 0,
    });

    res.status(201).json({
      message: "User created successfully",
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error creating user",
      error: error.message,
    });
  }
};

exports.updateCurrentLocation = async (req, res) => {
  try {
    const { userId } = req.params;
    const { latitude, longitude } = req.body;

    if (latitude == null || longitude == null) {
      return res
        .status(400)
        .json({ message: "latitude and longitude are required" });
    }

    const updatedUser = await UserService.updateCurrentLocation(
      userId,
      latitude,
      longitude
    );

    res.status(200).json({
      message: "Current location updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating location",
      error: error.message,
    });
  }
};

exports.loginUser = async (req, res) => {
  try {
    const { phone, current_location } = req.body;

    if (!phone) {
      return res.status(400).json({ message: "Phone is required" });
    }

    let user = await UserService.getUserByPhone(phone);

    if (!user) {
      user = await UserService.createUser({
        phone,
        current_location,
      });
    }

    let updatedUser = user;

    if (current_location?.latitude && current_location?.longitude) {
      updatedUser = await UserService.updateLocationAndAssignStore(
        user.userId,
        current_location.latitude,
        current_location.longitude
      );
    }

    const token = jwt.sign(
      { id: updatedUser._id, userId: updatedUser.userId, phone: updatedUser.phone, type: "customer" },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );
    res.status(200).json({
      message: "Login successful",
      token,
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error logging in",
      error: error.message,
    });
  }
};

exports.addAddress = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await UserService.addAddress(userId, req.body);
    res.status(200).json({
      message: "Address added successfully",
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error adding address",
      error: error.message,
    });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const users = await UserService.getAllUsers();
    res.status(200).json({
      message: "Users retrieved successfully",
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching users",
      error: error.message,
    });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await UserService.getUserById(userId);

    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const userObj = user.toObject();

    if (userObj.user_img) {
      userObj.user_img = `${baseUrl}/uploads/${userObj.user_img}`;
    } else {
      userObj.user_img = null;
    }

    res.status(200).json({
      message: "User retrieved successfully",
      data: userObj,
    });
  } catch (error) {
    res.status(404).json({
      message: "User not found",
      error: error.message,
    });
  }
};

exports.updateUserById = async (req, res) => {
  try {
    const { userId } = req.params;

    // Clone body safely
    const updateData = { ...req.body };

    // If image uploaded
    if (req.file) {
      updateData.user_img = `${req.file.filename}`;
    } else {
      // 🚫 DO NOT overwrite image if not sent
      delete updateData.user_img;
    }

    const updatedUser = await UserService.updateUserById(userId, updateData);

    // ✅ Send full image URL
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const userObj = updatedUser.toObject();

    if (userObj.user_img) {
      userObj.user_img = `${baseUrl}/uploads/${userObj.user_img}`;
    }

    res.status(200).json({
      message: "User updated successfully",
      data: userObj,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating user",
      error: error.message,
    });
  }
};

exports.selectUserStore = async (req, res) => {
  try {
    const { userId } = req.params;
    const { storeId } = req.body;

    if (!storeId) {
      return res.status(400).json({ message: "storeId is required" });
    }

    const updatedUser = await UserService.updateUserStore(userId, storeId);

    res.status(200).json({
      message: "User store updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating user store",
      error: error.message,
    });
  }
};

exports.updateAddress = async (req, res) => {
  try {
    const { userId, addressId } = req.params;
    const updatedUser = await UserService.updateAddress(
      userId,
      addressId,
      req.body
    );

    res.status(200).json({
      message: "Address updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating address",
      error: error.message,
    });
  }
};

exports.deleteAddress = async (req, res) => {
  try {
    const { userId, addressId } = req.params;

    const updatedUser = await UserService.deleteAddress(userId, addressId);

    res.status(200).json({
      message: "Address deleted successfully",
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error deleting address",
      error: error.message,
    });
  }
};

exports.deleteUserById = async (req, res) => {
  try {
    const { userId } = req.params;
    const deletedUser = await UserService.deleteUserById(userId);
    res.status(200).json({
      message: "User deleted successfully",
      data: deletedUser,
    });
  } catch (error) {
    res.status(404).json({
      message: "User not found",
      error: error.message,
    });
  }
};
