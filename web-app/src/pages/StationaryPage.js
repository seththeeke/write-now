import React from 'react';
import './../styles/StationaryPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import VerticalMenu from '../components/VerticalMenu';
import StationaryBody from '../components/StationaryBody';

class StationaryPage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <VerticalMenu></VerticalMenu>
                    <StationaryBody></StationaryBody>
                </div>
            </div>
        )
    }
}

export default StationaryPage;
