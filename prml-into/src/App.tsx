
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
import MultiDimensionalNetworkStudio from './components/graphs/MultiDimensionalNetworkStudio';
import NeuralNetworkTestPage from './components/graphs/NeuralNetworkTestPage';
import LinearModelsLanding from './components/graphs/LinearModelsLanding';
import LinearModelStudio from './components/graphs/LinearModelStudio';
import LinearModelTestPage from './components/graphs/LinearModelTestPage';
import ChapterWorkspace from './components/ChapterWorkspace';
import GraphicalModelsStudio from './components/graphs/GraphicalModelsStudio';
import GraphicalModelTestPage from './components/graphs/GraphicalModelTestPage';
import KernelMethodsStudio from './components/graphs/KernelMethodsStudio';

function LearnPdfRedirect() {
   useEffect(() => {
     window.location.replace('/Bishop-Pattern-Recognition-and-Machine-Learning-2006.pdf');
   }, []);
   return null;
}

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
        <Route path='/learn' element={<LearnPdfRedirect />} />
        <Route path='/chapters/:chapterId' element={<ChapterWorkspace />} />
        <Route path='/chapters/:chapterId/topics/:topicId' element={<ChapterWorkspace />} />
        <Route path='/scatter-graph' element={<HousePriceChart houses={houses} />} />
        <Route path = "/polynomial-fit" element={<PolynomialFitPage/>} />
        <Route path = "/maximum-likelihood" element={<MaximumLikelihood />} />
        <Route path = "/videos" element = {<VideosPage />}/>
        <Route path = "/binomial-graph" element = {<StatsPage/>}/>
        <Route path = "/multinomial" element = {<MultinomialGraph/>}/>
        <Route path = "/guassian" element = {<DistributionExplorer />}/>
        <Route path="/neural-network" element={<NeuralNetworkPage />} />
        <Route path="/neural-network/multidimensional" element={<MultiDimensionalNetworkStudio />} />
        <Route path="/neural-network/test" element={<NeuralNetworkTestPage />} />
        <Route path="/linear-models" element={<LinearModelsLanding />} />
        <Route path="/linear-models/:workflow" element={<LinearModelStudio />} />
        <Route path="/linear-models/test" element={<LinearModelTestPage />} />
        <Route path="/graphical-models" element={<GraphicalModelsStudio />} />
        <Route path="/graphical-models/test" element={<GraphicalModelTestPage />} />
        <Route path="/kernel-methods" element={<KernelMethodsStudio />} />
        
      </Routes>
      </>
  )
}

export default App
