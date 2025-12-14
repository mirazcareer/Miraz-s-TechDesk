import React from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import BASuite from './components/BASuite';
import PMSuite from './components/PMSuite';
import CommsHub from './components/CommsHub';
import HistoryPage from './components/HistoryPage';
import CVReview from './components/CVReview';
import ProposalReview from './components/ProposalReview';

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/ba" element={<BASuite />} />
          <Route path="/pm" element={<PMSuite />} />
          <Route path="/comms" element={<CommsHub />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/cv-review" element={<CVReview />} />
          <Route path="/proposal-review" element={<ProposalReview />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;