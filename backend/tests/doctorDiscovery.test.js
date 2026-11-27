const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");

const Doctor = require("../models/Doctor");
const Specialty = require("../models/Specialty");
const Clinic = require("../models/Clinic");
const User = require("../models/User");
const DoctorAvailability = require("../models/DoctorAvailability");
const Review = require("../models/Review");
const {
  businessDateTimeToUtc,
  getBusinessDate,
  getBusinessMinutes,
  getCurrentBusinessDate,
} = require("../utils/timezone");
const {
  getDoctorDetails,
  getDoctorSlots,
  generateSlots,
  listDoctors,
} = require("../controllers/doctorController");

const doctorId = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439012";
const specialtyId = "507f1f77bcf86cd799439013";
const clinicId = "507f1f77bcf86cd799439014";

const approvedDoctor = {
  _id: doctorId,
  userId,
  specialtyIds: [specialtyId],
  clinicIds: [clinicId],
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 10,
  consultationFee: 1000,
  bio: "Experienced doctor",
  isAvailable: true,
  verificationStatus: "approved",
};

const doctorUser = {
  _id: userId,
  name: "Dr. Jane Doe",
  email: "private@example.com",
  role: "doctor",
  isActive: true,
  passwordHash: "must-not-leak",
};

const specialty = {
  _id: specialtyId,
  name: "Cardiology",
  description: "Heart care",
  active: true,
};

const clinic = {
  _id: clinicId,
  name: "Central Clinic",
  address: "12 Main Street",
  city: "Chennai",
  postalCode: "600001",
  latitude: 13.08,
  longitude: 80.27,
};

const originalMethods = new Map(
  [
    [Doctor, ["find", "findOne", "countDocuments"]],
    [Specialty, ["find"]],
    [Clinic, ["find"]],
    [User, ["find", "findOne"]],
    [DoctorAvailability, ["find"]],
    [Review, ["find"]],
  ].map(([model, methods]) => [
    model,
    methods.map((method) => [method, model[method]]),
  ]),
);

function chain(result, error) {
  const query = {
    select() {
      return query;
    },
    sort() {
      return query;
    },
    skip() {
      return query;
    },
    limit() {
      return query;
    },
    lean: async () => {
      if (error) {
        throw error;
      }
      return result;
    },
  };
  return query;
}

function configureCommonMocks({ doctors = [approvedDoctor] } = {}) {
  User.find = (query) =>
    chain(
      query._id
        ? [doctorUser]
        : [{ _id: userId }],
    );
  User.findOne = () => chain(doctorUser);
  Specialty.find = (query) =>
    chain(query.name || query._id ? [specialty] : [specialty]);
  Clinic.find = () => chain([clinic]);
  Doctor.find = () => chain(doctors);
  Doctor.countDocuments = async () => doctors.length;
  Doctor.findOne = () => chain(doctors[0] || null);
  Review.find = () => chain([]);
}

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function request(query = {}, params = {}) {
  return { query, params };
}

afterEach(() => {
  for (const [model, methods] of originalMethods) {
    for (const [method, originalMethod] of methods) {
      model[method] = originalMethod;
    }
  }
});

test("lists approved doctors with safe public fields and pagination", async () => {
  configureCommonMocks();
  const res = response();

  await listDoctors(request(), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.doctors.length, 1);
  assert.equal(res.body.doctors[0].name, "Dr. Jane Doe");
  assert.equal(res.body.doctors[0].specialties[0].name, "Cardiology");
  assert.equal(res.body.doctors[0].clinics[0].city, "Chennai");
  assert.equal(res.body.doctors[0].passwordHash, undefined);
  assert.equal(res.body.doctors[0].email, undefined);
  assert.equal(res.body.doctors[0].verificationStatus, undefined);
  assert.deepEqual(res.body.pagination, {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });
});

test("returns photo URLs in approved doctor listings and details", async () => {
  const photoUrl =
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg";
  configureCommonMocks({
    doctors: [{ ...approvedDoctor, photoUrl }],
  });

  const listResponse = response();
  await listDoctors(request(), listResponse);
  assert.equal(listResponse.body.doctors[0].photoUrl, photoUrl);

  const detailsResponse = response();
  await getDoctorDetails(request({}, { doctorId }), detailsResponse);
  assert.equal(detailsResponse.body.doctor.photoUrl, photoUrl);
});

test("accepts doctor name, specialty, clinic and location filters", async () => {
  configureCommonMocks();
  const queries = [];
  User.find = (query) => {
    queries.push({ model: "user", query });
    return chain(query._id ? [doctorUser] : [{ _id: userId }]);
  };
  Specialty.find = (query) => {
    queries.push({ model: "specialty", query });
    return chain([specialty]);
  };
  Clinic.find = (query) => {
    queries.push({ model: "clinic", query });
    return chain([clinic]);
  };
  Doctor.find = (query) => {
    queries.push({ model: "doctor", query });
    return chain([approvedDoctor]);
  };

  const res = response();
  await listDoctors(
    request({
      name: "Jane",
      specialty: "Cardiology",
      clinic: "Central",
      location: "Chennai",
      page: "2",
      limit: "5",
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.pagination.page, 2);
  assert.equal(res.body.pagination.limit, 5);
  assert.ok(queries.some(({ model, query }) => model === "user" && query.name));
  assert.ok(
    queries.some(({ model, query }) => model === "specialty" && query.name),
  );
  assert.ok(queries.some(({ model, query }) => model === "clinic" && query.$or));
});

test("supports availability, fee, language and consultation filters", async () => {
  configureCommonMocks();
  let doctorQuery;
  Doctor.find = (query) => {
    doctorQuery = query;
    return chain([approvedDoctor]);
  };

  const res = response();
  await listDoctors(
    request({
      availability: "true",
      minFee: "500",
      maxFee: "1500",
      language: "English",
      consultationType: "telemedicine",
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(doctorQuery.isAvailable, true);
  assert.deepEqual(doctorQuery.consultationFee, { $gte: 500, $lte: 1500 });
  assert.deepEqual(doctorQuery.languagesSpoken, {
    $elemMatch: { $regex: "English", $options: "i" },
  });
  assert.equal(doctorQuery.consultationTypes, "telemedicine");
});

test("rejects an invalid doctor fee range", async () => {
  configureCommonMocks();
  const res = response();

  await listDoctors(request({ minFee: "1500", maxFee: "500" }), res);

  assert.equal(res.statusCode, 400);
});

test("rejects invalid discovery query parameters", async () => {
  const res = response();

  await listDoctors(request({ limit: "0", unknown: "value" }), res);

  assert.equal(res.statusCode, 400);
});

test("returns approved doctor details without private user fields", async () => {
  configureCommonMocks();
  const res = response();

  await getDoctorDetails(request({}, { doctorId }), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.doctor.id, doctorId);
  assert.equal(res.body.doctor.name, "Dr. Jane Doe");
  assert.equal(res.body.doctor.email, undefined);
  assert.equal(res.body.doctor.passwordHash, undefined);
  assert.equal(res.body.doctor.verificationStatus, undefined);
});

test("returns 400 for invalid doctor IDs and 404 for missing doctors", async () => {
  const invalidRes = response();
  await getDoctorDetails(request({}, { doctorId: "bad-id" }), invalidRes);
  assert.equal(invalidRes.statusCode, 400);

  configureCommonMocks({ doctors: [] });
  const missingRes = response();
  await getDoctorDetails(request({}, { doctorId }), missingRes);
  assert.equal(missingRes.statusCode, 404);
});

test("generates future published slots and excludes breaks", () => {
  const slots = generateSlots(
    {
      date: new Date("2099-01-02T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "14:00",
      slotDuration: 30,
      breaks: [{ startTime: "11:00", endTime: "12:00" }],
    },
    new Date("2099-01-01T10:00:00.000Z"),
  );

  assert.deepEqual(slots, [
    { date: "2099-01-02", startTime: "09:00", endTime: "09:30" },
    { date: "2099-01-02", startTime: "09:30", endTime: "10:00" },
    { date: "2099-01-02", startTime: "10:00", endTime: "10:30" },
    { date: "2099-01-02", startTime: "10:30", endTime: "11:00" },
    { date: "2099-01-02", startTime: "12:00", endTime: "12:30" },
    { date: "2099-01-02", startTime: "12:30", endTime: "13:00" },
    { date: "2099-01-02", startTime: "13:00", endTime: "13:30" },
    { date: "2099-01-02", startTime: "13:30", endTime: "14:00" },
  ]);
});

test("does not generate slots for past availability", () => {
  const slots = generateSlots(
    {
      date: new Date("2098-01-02T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "10:00",
      slotDuration: 30,
      breaks: [],
    },
    new Date("2099-01-01T10:00:00.000Z"),
  );

  assert.deepEqual(slots, []);
});

test("returns only bookable published slots for an approved doctor", async () => {
  configureCommonMocks();
  let availabilityQuery;
  DoctorAvailability.find = (query) => {
    availabilityQuery = query;
    return chain([
      {
        doctorId,
        status: "published",
        date: new Date("2099-01-02T00:00:00.000Z"),
        startTime: "09:00",
        endTime: "10:00",
        slotDuration: 30,
        breaks: [],
      },
    ]);
  };
  const res = response();

  await getDoctorSlots(request({}, { doctorId }), res);

  assert.equal(res.statusCode, 200);
  assert.equal(availabilityQuery.status, "published");
  assert.ok(availabilityQuery.date.$gte instanceof Date);
  assert.deepEqual(res.body.slots, [
    { date: "2099-01-02", startTime: "09:00", endTime: "09:30" },
    { date: "2099-01-02", startTime: "09:30", endTime: "10:00" },
  ]);
});

test("excludes unpublished availability and unapproved doctors from slots", async () => {
  configureCommonMocks();
  DoctorAvailability.find = () => chain([]);
  const unpublishedRes = response();

  await getDoctorSlots(request({}, { doctorId }), unpublishedRes);

  assert.equal(unpublishedRes.statusCode, 200);
  assert.deepEqual(unpublishedRes.body.slots, []);

  configureCommonMocks({
    doctors: [{ ...approvedDoctor, verificationStatus: "pending" }],
  });
  const unapprovedRes = response();
  await getDoctorSlots(request({}, { doctorId }), unapprovedRes);
  assert.equal(unapprovedRes.statusCode, 404);
});

test("excludes elapsed slots on the current date", () => {
  const now = new Date();
  const date = getCurrentBusinessDate(now);
  const currentMinutes = getBusinessMinutes(now);
  const start = `${String(Math.floor(Math.max(0, currentMinutes - 60) / 60)).padStart(2, "0")}:${String(Math.max(0, currentMinutes - 60) % 60).padStart(2, "0")}`;
  const end = `${String(Math.floor(Math.min(1439, currentMinutes + 60) / 60)).padStart(2, "0")}:${String(Math.min(1439, currentMinutes + 60) % 60).padStart(2, "0")}`;
  const slots = generateSlots(
    {
      date: new Date(`${date}T00:00:00.000Z`),
      startTime: start,
      endTime: end,
      slotDuration: 30,
      breaks: [],
    },
    now,
  );

  assert.ok(
    slots.every(
      (slot) =>
        slot.endTime >
        `${String(Math.floor(currentMinutes / 60)).padStart(2, "0")}:${String(currentMinutes % 60).padStart(2, "0")}`,
    ),
  );
});

test("generates a 09:00 Asia/Kolkata slot from a canonical date key", () => {
  const slots = generateSlots(
    {
      date: new Date("2099-01-02T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "10:00",
      slotDuration: 30,
      breaks: [],
    },
    businessDateTimeToUtc("2099-01-01", "12:00"),
  );

  assert.equal(getBusinessDate(new Date("2099-01-02T00:00:00.000Z")), "2099-01-02");
  assert.deepEqual(slots, [
    { date: "2099-01-02", startTime: "09:00", endTime: "09:30" },
    { date: "2099-01-02", startTime: "09:30", endTime: "10:00" },
  ]);
});

test("excludes unapproved doctors from public discovery", async () => {
  configureCommonMocks();
  let doctorQuery;
  Doctor.find = (query) => {
    doctorQuery = query;
    return chain([]);
  };
  const res = response();

  await listDoctors(request(), res);

  assert.equal(res.statusCode, 200);
  assert.equal(doctorQuery.verificationStatus, "approved");
  assert.deepEqual(res.body.doctors, []);
});

test("returns an empty slot list when the doctor has no published availability", async () => {
  configureCommonMocks();
  DoctorAvailability.find = () => chain([]);
  const res = response();

  await getDoctorSlots(request({}, { doctorId }), res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.slots, []);
});

test("handles slot database errors safely", async () => {
  configureCommonMocks();
  DoctorAvailability.find = () => chain(null, new Error("database details"));
  const res = response();

  await getDoctorSlots(request({}, { doctorId }), res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to retrieve doctor slots." });
});

test("handles discovery database errors safely", async () => {
  User.find = () => {
    throw new Error("database details");
  };
  const res = response();

  await listDoctors(request(), res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to retrieve doctors." });
});
