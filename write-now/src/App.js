import React from 'react';
import {userContext} from './userContext';
import './App.css';
import AppFooter from './components/AppFooter';
import PublicHomePage from './pages/PublicHomePage';
import { Amplify, Auth } from 'aws-amplify';
import awsconfig from './aws-exports';
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import UserHomePage from './pages/UserHomePage';

Amplify.configure(awsconfig);

class App extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      user: ""
    };

    this.logout = this.logout.bind(this);
    this.login = this.login.bind(this);
  }

  async logout() {
    try {
      await Auth.signOut();
      this.setState({
        user: ""
      });
    } catch (error) {
      console.log('error signing out: ', error);
    }
  }

  async login() {
    let email = document.getElementById("emailInput").value;
    let nameReplace = email.replace(/@.*$/,"");
    let username = nameReplace!==email ? nameReplace : null;
    let password = document.getElementById("passwordInput").value;
    try {
        const user = await Auth.signIn(username, password);
        this.setState({
          user: user.signInUserSession.accessToken.jwtToken
        });
    } catch (error) {
        console.log('error signing in', error);
    }
  }

  render() {
    const contextValue = {
      user: this.state.user,
      logoutUser: this.logout,
      loginUser: this.login
    }

    return (
      <userContext.Provider value={contextValue}>
        <div className="App">
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<PublicHomePage />} />
              <Route path="/profile" element={<UserHomePage />}>
                <Route index element={<UserHomePage />} />
                <Route path="letters" element={<UserHomePage />} />
                <Route path="notifications" element={<UserHomePage />} />
                <Route path="store" element={<UserHomePage />} />
              </Route>
              {/* <Route path="*" element={<NoPage />} /> */}
            </Routes>
          </BrowserRouter>
          <AppFooter></AppFooter>
        </div>
      </userContext.Provider>
    );
  }
}
export default App;