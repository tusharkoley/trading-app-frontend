import api from "../api";

const base = "/portfolio/";
const request = (token, signal) => ({ portfolioSession: token, signal });

export const portfolioApi = {
  list: async (resource, params, token, signal) => (await api.get(`${base}${resource}/`, { ...request(token, signal), params })).data,
  detail: async (resource, id, token, signal) => (await api.get(`${base}${resource}/${id}/`, request(token, signal))).data,
  create: async (resource, body, token) => (await api.post(`${base}${resource}/`, body, request(token))).data,
  update: async (resource, id, body, token) => (await api.patch(`${base}${resource}/${id}/`, body, request(token))).data,
  action: async (resource, id, action, body, token) => (await api.post(`${base}${resource}/${id}/${action}/`, body, request(token))).data,
  summary: async (id, token, signal) => (await api.get(`${base}assets/${id}/summary/`, request(token, signal))).data,
  valuations: async (id, params, token, signal) => (await api.get(`${base}assets/${id}/valuations/`, { ...request(token, signal), params })).data,
  all: async (resource, token, signal) => {
    const results = [];
    for (let page = 1; ; page += 1) {
      const data = await portfolioApi.list(resource, { page, page_size: 100 }, token, signal);
      results.push(...data.results);
      if (!data.next) return results;
    }
  },
};
