import React from 'react';
import './../styles/StorePage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';

class StorePage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div>
                    This is the store page
                </div>
            </div>
        )
    }
}

export default StorePage;
