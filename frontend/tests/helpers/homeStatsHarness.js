// Stub of the statistics API: every call stays pending until the test settles it.
export const requests = [];

export const getStats = () =>
  new Promise((resolve, reject) => {
    requests.push({ resolve, reject });
  });
