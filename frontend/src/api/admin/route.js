import request from '@/api/request';

export const getRouteRateLimits = () => {
  return request({
    url: '/admin/route/ratelimits',
    method: 'GET',
  });
};

export const updateRouteRateLimit = (data) => {
  return request({
    url: '/admin/route/ratelimits',
    method: 'PUT',
    data,
  });
};

export const resetRouteRateLimit = (data) => {
  return request({
    url: '/admin/route/ratelimits',
    method: 'DELETE',
    data,
  });
};

export const updateGlobalRouteRateLimit = (data) => {
  return request({
    url: '/admin/route/ratelimits/global',
    method: 'PUT',
    data,
  });
};

export const resetGlobalRouteRateLimit = () => {
  return request({
    url: '/admin/route/ratelimits/global',
    method: 'DELETE',
  });
};
