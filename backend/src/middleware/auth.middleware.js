const jwt = require("jsonwebtoken");
const prisma = require("../utils/prisma");

const authenticate = (attendance = false) => async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized, token missing" });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        employeeId: true,
        isActive: true
      }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: "User not active or not found" });
    }

    if (user.role === 'STAFF' && !attendance) {
      return res.status(403).json({message:'Staff accounts can only access attendance.'});
    }
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ message: "Not authorized, invalid token" });
    }
    return res.status(503).json({ message: "Unable to check session. Please retry." });
  }
};

const allowRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    next();
  };
};

module.exports = {
  protect: authenticate(),
  protectAttendance: authenticate(true),
  allowRoles
};