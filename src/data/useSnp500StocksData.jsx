import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import ServerURL from "./config";
import { MARKET_STALE_TIME } from "./marketCache";

const fetchSnp500Stocks = async () => {
  const response = await axios.get(`${ServerURL}/stocks/companies/`);
  return response.data;
};

const fetchPricebyTicker = async (ticker) => {
  const response = await axios.get(
    `${ServerURL}/stocks/company/${ticker}/prices/`
  );

  console.log(response.data);

  return response.data;

  // if (Array.isArray(response.data)) {
  //   // If it's an array, convert each element to an object
  //   const prices = response.data.map((priceData) => {
  //     ticker: priceData.ticker || "unknown";
  //   });
  // }
  // return prices;
};

const fetchLatestTechnicals = async (rsMin = null) => {
  const response = await axios.get(`${ServerURL}/stocks/technicals/latest/`, {
    params: rsMin !== null ? { rs_min: rsMin } : {},
  });
  return response.data;
};

const fetchLatestPrices = async () => {
  const response = await axios.get(`${ServerURL}/stocks/prices/latest/`);
  // Keep the query pending through React Query's retries during price imports.
  if (!Array.isArray(response.data) || response.data.length === 0) {
    throw new Error("Latest prices unavailable");
  }
  return response.data;
};

const fetchLatestTechnicalByTicker = async (ticker) => {
  if (!ticker) {
    return {};
  }

  const response = await axios.get(
    `${ServerURL}/stocks/company/${ticker}/technicals/latest/`
  );
  return response.data;
};

const fetchIndustryPerformanceRankings = async ({ months, country }) => {
  const response = await axios.get(`${ServerURL}/stocks/industries/performance/`, {
    params: {
      months,
      ...(country ? { country } : {}),
    },
  });

  if (!Array.isArray(response.data?.rankings)) {
    throw new Error("Invalid industry rankings response");
  }
  return response.data;
};

export const usePriceDatabyTicker = (ticker) => {
  const {
    isLoading,
    error,
    data: stocks = [],
  } = useQuery({
    queryKey: ["fetchPricesByTicker", ticker],
    queryFn: () => fetchPricebyTicker(ticker),
    enabled: !!ticker,
    placeholderData: [],
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return { isLoading, error, stocks };
};

export const useSnp500StocksData = () => {
  const {
    isPending,
    isFetching,
    error,
    data: stocks = [],
  } = useQuery({
    queryKey: ["fetchSnp500Stocks"],
    queryFn: () => fetchSnp500Stocks(),
    staleTime: MARKET_STALE_TIME,
    gcTime: MARKET_STALE_TIME,
    refetchOnWindowFocus: true,
  });
  const isLoading = isPending || (isFetching && !stocks?.length);
  return { isLoading, error, stocks };
};

export const useLatestTechnicalByTicker = (ticker) => {
  const {
    isLoading,
    error,
    data: technical = {},
  } = useQuery({
    queryKey: ["fetchLatestTechnicalByTicker", ticker],
    queryFn: () => fetchLatestTechnicalByTicker(ticker),
    enabled: !!ticker,
    placeholderData: {},
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return { isLoading, error, technical };
};

// Support deployment before the first successful snapshot publication.
async function fetchLiveHome() {
  const [companies, prices, technicals] = await Promise.all([
    fetchSnp500Stocks(), fetchLatestPrices(), fetchLatestTechnicals(),
  ]);
  const byTicker = (rows) => new Map(rows.map((row) => [row.ticker, row]));
  const closes = byTicker(prices);
  const scores = byTicker(technicals);
  return {
    stocks: companies.map((company) => ({
      ...company,
      latest_close: closes.get(company.ticker)?.close,
      latest_price_date: closes.get(company.ticker)?.date,
      rs_industry: scores.get(company.ticker)?.rs_industry,
    })),
  };
}

function snapshotQuery(page, params = {}) {
  const home = page === "home";
  return {
    queryKey: ["marketSnapshot", page, params],
    queryFn: async ({ signal }) => {
      // The browser revalidates private, no-cache responses using their ETag.
      const { data, status } = await axios.get(`${ServerURL}/stocks/snapshots/${page}/`, {
        params, signal, timeout: 15000,
        validateStatus: (status) => status === 200 || status === 404,
      });
      if (status === 404) {
        return home ? fetchLiveHome() : fetchIndustryPerformanceRankings(params);
      }
      const rows = home ? data?.stocks : data?.rankings;
      if (!Array.isArray(rows) || (home && !rows.length)) {
        throw new Error("Invalid market snapshot");
      }
      return data;
    },
    staleTime: 60_000,
    gcTime: MARKET_STALE_TIME,
    refetchOnWindowFocus: true,
    retry: 1,
  };
}

const homeQuery = snapshotQuery("home");
const rankingQuery = (months = 3, country = "") =>
  snapshotQuery("industry-ranking", { months, country });

export const useHomeSnapshot = () => useQuery(homeQuery);

export function useIndustryPerformanceRankings({ months, country } = {}) {
  const result = useQuery(rankingQuery(months, country));
  return {
    ...result,
    isLoading: result.isPending || (result.isFetching && !result.data?.rankings?.length),
  };
}

export function preloadHomeData(queryClient) {
  // Check once per launch even if IndexedDB was updated very recently.
  return Promise.all([homeQuery, rankingQuery()].map((query) =>
    queryClient.prefetchQuery({ ...query, staleTime: 0 })
  ));
}
