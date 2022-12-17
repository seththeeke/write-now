import React from 'react';
import './../styles/PublicHomePage.css';
import './../App.css';
import HomePageLetterEditor from './../components/HomePageLetterEditor';
import HowItWorksSection from './../components/HowItWorksSection';
import HomePageHeader from './../components/HomePageHeader';
import CarouselHomePageSection from '../components/CarouselHomePageSection';

class PublicHomePage extends React.Component {
    render() {
        return (
            <div>
                <HomePageHeader></HomePageHeader>
                <HomePageLetterEditor></HomePageLetterEditor>
                <HowItWorksSection></HowItWorksSection>
                <CarouselHomePageSection></CarouselHomePageSection>
            </div>
        )
    }
}

export default PublicHomePage;
