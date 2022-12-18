import React from 'react';
import './../styles/StorePage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import VerticalMenu from '../components/VerticalMenu';

class StorePage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <VerticalMenu></VerticalMenu>
                    This is the store page
                </div>
            </div>
        )
    }
}

export default StorePage;
