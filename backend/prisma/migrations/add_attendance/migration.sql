CREATE TABLE "AttendanceOffice" (
 "branchId" integer PRIMARY KEY REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 latitude double precision NOT NULL, longitude double precision NOT NULL,
 "updatedBy" integer NOT NULL, "updatedAt" timestamp(3) NOT NULL
);
ALTER TABLE "AttendanceOffice" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "AttendanceOffice" FROM anon, authenticated;
CREATE TABLE "Attendance" (
 "inDistance" integer, "outDistance" integer, "inAccuracy" integer, "outAccuracy" integer,
 "employeeId" integer NOT NULL REFERENCES "Employee"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
 "shiftDay" text NOT NULL,
 "recordedBy" integer NOT NULL,
 "checkIn" timestamptz(3),
 "checkOut" timestamptz(3),
 "leave" boolean NOT NULL DEFAULT false,
 PRIMARY KEY ("employeeId","shiftDay"),
 CHECK ("leave" = ("checkIn" IS NULL)),
 CHECK ("checkOut" IS NULL OR ("checkIn" IS NOT NULL AND "checkOut" >= "checkIn"))
);
ALTER TABLE "Attendance" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "Attendance" FROM anon, authenticated;
CREATE UNIQUE INDEX "one_employee_login" ON "User" ("employeeId") WHERE "employeeId" IS NOT NULL;
