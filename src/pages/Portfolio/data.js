import { createContext, useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { portfolioApi } from "../../data/portfolioApi";
import { getSessionToken } from "../../idleSession";

export const PortfolioSession = createContext(null);
export const usePortfolioSession = () => useContext(PortfolioSession);

export function useRegistry(resource, params = {}) {
  const token = usePortfolioSession();
  return useQuery({ queryKey: ["portfolio", token, resource, params],
    queryFn: ({ signal }) => portfolioApi.list(resource, params, token, signal),
    staleTime: 20000, retry: (count, error) => count < 1 && (!error.response || error.response.status >= 500),
  });
}

export function useOptions(resource) {
  const token = usePortfolioSession();
  return useQuery({ queryKey: ["portfolio", token, resource, "options"],
    queryFn: ({ signal }) => portfolioApi.all(resource, token, signal), staleTime: 60000, retry: false,
  });
}

export function useAsset(id) {
  const token = usePortfolioSession();
  return useQuery({ queryKey: ["portfolio", token, "asset", id],
    queryFn: ({ signal }) => portfolioApi.detail("assets", id, token, signal), retry: false,
  });
}

export function useSummary(id) {
  const token = usePortfolioSession();
  return useQuery({ queryKey: ["portfolio", token, "summary", id],
    queryFn: ({ signal }) => portfolioApi.summary(id, token, signal), retry: false,
  });
}

export function useValuations(id, page) {
  const token = usePortfolioSession();
  return useQuery({ queryKey: ["portfolio", token, "valuations", id, page],
    queryFn: ({ signal }) => portfolioApi.valuations(id, { page, page_size: 10 }, token, signal), retry: false,
  });
}

export function usePortfolioWrite(operation) {
  const token = usePortfolioSession();
  const client = useQueryClient();
  return useMutation({ mutationFn: body => operation(body, token), retry: false,
    onSuccess: () => { if (getSessionToken() === token) return client.invalidateQueries({ queryKey: ["portfolio", token] }); },
  });
}
