
import { Route, Routes } from 'react-router-dom'
import './App.css'
import HeaderPage from './components/header'
import HousePriceChart from './components/graphs/scatergraph'
import { getHouses, type MelbourneHouse } from './utils';
import { useEffect, useState } from 'react';
import PolynomialFitPage from './components/graphs/polynomialFitGraph';
import MaximumLikelihood from './components/graphs/maximumlikelihood';
import Introduction from './components/intoduction';
import VideosPage from './components/videos';
import StatsPage from './components/graphs/binomialGraph';
import MultinomialGraph from './components/graphs/multinomialGraph';
import DistributionExplorer from './components/graphs/guassian';
import NeuralNetworkPage from './components/graphs/neuralNetwork';
import LearningWorkspace from './components/LearningWorkspace';

function App() {
   const [houses, setHouses] = useState<MelbourneHouse[]>([]);
     useEffect(() => {
       const fetchHouses = async () => {
         try {
           const data = await getHouses();
           setHouses(data);
         } catch (error) {
           console.error("Failed to fetch houses:", error);
         }
       };
   
       fetchHouses();
     }, []);

  return (
      <>
      <HeaderPage />
      <Routes>
        <Route path='/' element={<Introduction/>} />
        <Route path='/learn' element={<LearningWorkspace />} />
        <Route path='/scatter-graph' element={<HousePriceChart houses={houses} />} />
        <Route path = "/polynomial-fit" element={<PolynomialFitPage/>} />
        <Route path = "/maximum-likelihood" element={<MaximumLikelihood />} />
        <Route path = "/videos" element = {<VideosPage />}/>
        <Route path = "/binomial-graph" element = {<StatsPage/>}/>
        <Route path = "/multinomial" element = {<MultinomialGraph/>}/>
        <Route path = "/guassian" element = {<DistributionExplorer />}/>
        <Route path="/neural-network" element={<NeuralNetworkPage />} />
        
      </Routes>
      </>
  )
}

export default App
