import React from 'react';
import './SearchBar.css';

class SearchBar extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      "searchTerm": "",
      "color": ""
    };
    this.search = this.search.bind(this);
    this.handleTermChange = this.handleTermChange.bind(this);
    this.handleKeyPress = this.handleKeyPress.bind(this);
    this.handleClick = this.handleClick.bind(this);
  }

  handleClick(event) {
    if (event.target.setSelectionRange) {
      event.target.setSelectionRange(0, event.target.value.length);
    }
  }

  handleKeyPress(event) {
    if (event.key === 'Enter' && event.target.value) {
      this.search();
    }
  }

  handleTermChange(event) {
    this.setState({searchTerm: event.target.value});
  }

  search() {
    if (this.props.noInput) {
      this.props.onSearch('');
      return;
    }
    this.state.searchTerm && this.props.onSearch(this.state.searchTerm);
  }

  render() {
    const activeColor = this.props.color || '#000000';
    const { genres } = this.props;

    return (
      <div className="SearchBar">
        {this.props.noInput ? null : genres && genres.length ? (
          <select
            id="search-input"
            className="genre-select"
            value={this.state.searchTerm}
            onChange={this.handleTermChange}
          >
            <option value="" disabled>Select a genre</option>
            {genres.map((genre) => (
              <option key={genre} value={genre}>{genre}</option>
            ))}
          </select>
        ) : (
          <input id="search-input" placeholder="Enter a Genre" onChange={this.handleTermChange} onKeyPress={this.handleKeyPress} onClick={this.handleClick} />
        )}
        <button
          type="button"
          className='uiverse-button'
          style={{
            '--button-color': activeColor,
            '--button-hover-color': activeColor,
            '--button-rotation': '2deg',
          }}
          onClick={this.search}
        >
          <span className="uiverse-button-sweep" />
          <span className="uiverse-button-icon">
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <path d="M26 20.5v23l18-11.5-18-11.5Z" />
            </svg>
          </span>
        </button>
      </div>
    );
  }
}

export default SearchBar;