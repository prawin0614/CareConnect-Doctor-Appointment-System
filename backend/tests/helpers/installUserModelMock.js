const userModulePath = require.resolve("../../models/User");
const originalUserModule = require.cache[userModulePath];

function roleForId(id) {
  const value = String(id);
  if (value.startsWith("doctor")) {
    return "doctor";
  }
  if (value.startsWith("admin")) {
    return "admin";
  }
  if (value.startsWith("integration")) {
    return "doctor";
  }
  return "patient";
}

require.cache[userModulePath] = {
  id: userModulePath,
  filename: userModulePath,
  loaded: true,
  exports: {
    findById(id) {
      return {
        select() {
          return {
            lean: async () => ({
              _id: id,
              role: roleForId(id),
              isActive: true,
            }),
          };
        },
      };
    },
  },
};

module.exports = function restoreUserModel() {
  if (originalUserModule) {
    require.cache[userModulePath] = originalUserModule;
  } else {
    delete require.cache[userModulePath];
  }
};
