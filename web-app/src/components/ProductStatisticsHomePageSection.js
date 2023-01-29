import React from 'react';
import './../styles/ProductStatisticsHomePageSection.css';
import './../App.css';
import CircularProgress from '@mui/material/CircularProgress';

class ProductStatisticsHomePageSection extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            isLoadingPage: true
        };
        
        this.loadCount = this.loadCount.bind(this);
    }

    componentDidMount() {
        this.loadCount();
    }

    loadCount() {
        this.setState({
            stationaryCount: 100,
            letterCount: 172,
            fontCount: 300,
            isLoadingPage: false
        });
        // this.props.publicDocumentsService.getProductStatistics().then(
        //     function(response){
        //         console.log(response);
        //         this.setState({
        //             count: [response.data.response],
        //             isLoadingPage: false
        //         });
        //     }.bind(this),
        //     function(error){
        //         this.setState({
        //             count: 100,
        //             isLoadingPage: false
        //         });
        //     }.bind(this));
    }

    render() {
        return (
            <div className="statistics-container">
                <div className="statistics-boxes-container">
                    <div className="single-statistic-container">
                        <div className="statistic-number-container">
                            > {this.state.stationaryCount}
                        </div>
                        <div className="statistics-subtitle-container">
                            Stationaries
                        </div>
                    </div>
                    <div className="single-statistic-container">
                        <div className="statistic-number-container big-stat">
                            {this.state.letterCount}
                        </div>
                        <div className="statistics-subtitle-container big-stat-title">
                            Letters Created
                        </div>
                    </div>
                    <div className="single-statistic-container">
                        <div className="statistic-number-container">
                            > {this.state.fontCount}
                        </div>
                        <div className="statistics-subtitle-container">
                            Fonts
                        </div>
                    </div>
                </div>
                <div className="page-loading-spinner" hidden={!this.state.isLoadingPage}>
                    <div className="page-loading-spinner-container">
                        <CircularProgress size="5rem" />
                    </div>
                </div>
            </div>
        )
    }
}
export default ProductStatisticsHomePageSection;