/* eslint-disable react/prop-types */
import { NavLink, Route, Routes, Navigate } from "react-router-dom";
import { PortfolioSession } from "./data";
import PortfolioHome from "./PortfolioHome";
import MyAssets from "./MyAssets";
import AddAsset from "./AddAsset";
import AssetDetail from "./AssetDetail";
import "./portfolio.css";

export default function PortfolioApp({ token, onLogin }) {
  if (!token) return <section className="pf-app"><div className="pf-panel pf-login"><span className="pf-eyebrow">YOUR PERSONAL PORTFOLIO</span><h1>A clear view of what you own.</h1><p>Sign in to manage your portfolios, assets and financial records.</p><button className="btn btn-primary" onClick={onLogin}>Sign in to Trajen</button></div></section>;
  return <PortfolioSession.Provider value={token}><section className="pf-app">
    <div className="pf-module-heading"><div><span className="pf-eyebrow">TRAJEN APPLICATIONS</span><h1>Portfolio Tracker</h1></div><span className="pf-private">Personal workspace</span></div>
    <nav className="pf-tabs" aria-label="Portfolio navigation"><NavLink end to="/portfolio">Portfolios</NavLink><NavLink to="/portfolio/assets">My Assets</NavLink><NavLink to="/portfolio/add">Add Asset</NavLink></nav>
    <Routes><Route index element={<PortfolioHome />} /><Route path="assets" element={<MyAssets />} /><Route path="add" element={<AddAsset />} /><Route path="assets/:id" element={<AssetDetail />} /><Route path="*" element={<Navigate to="/portfolio" replace />} /></Routes>
  </section></PortfolioSession.Provider>;
}
