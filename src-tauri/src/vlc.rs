use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VlcStatus {
    pub state: String,
    pub position: f64,
    pub time: i64,
    pub length: i64,
    pub volume: i32,
}

#[derive(Debug)]
pub struct VlcClient {
    client: Client,
    base_url: String,
    password: String,
}

impl VlcClient {
    pub fn new(port: u16, password: &str) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(5))
            .build()
            .unwrap();

        Self {
            client,
            base_url: format!("http://localhost:{}", port),
            password: password.to_string(),
        }
    }

    pub async fn status(&self) -> Result<VlcStatus, String> {
        let url = format!("{}/requests/status.xml", self.base_url);
        let resp = self
            .client
            .get(&url)
            .basic_auth("", Some(&self.password))
            .send()
            .await
            .map_err(|e| format!("VLC conn fail: {}", e))?;

        let body = resp.text().await.map_err(|e| format!("read fail: {}", e))?;
        parse_vlc_status(&body)
    }

    pub async fn play(&self) -> Result<(), String> {
        self.send_command("pl_play").await
    }

    pub async fn pause(&self) -> Result<(), String> {
        self.send_command("pl_pause").await
    }

    pub async fn seek(&self, seconds: i64) -> Result<(), String> {
        self.send_command(&format!("seek&val={}", seconds)).await
    }

    async fn send_command(&self, command: &str) -> Result<(), String> {
        let url = format!(
            "{}/requests/status.xml?command={}",
            self.base_url, command
        );
        let resp = self
            .client
            .get(&url)
            .basic_auth("", Some(&self.password))
            .send()
            .await
            .map_err(|e| format!("VLC cmd fail: {}", e))?;

        if resp.status().is_success() {
            Ok(())
        } else {
            Err(format!("VLC cmd status: {}", resp.status()))
        }
    }
}

fn parse_vlc_status(xml: &str) -> Result<VlcStatus, String> {
    let state = extract_tag(xml, "state").unwrap_or("stopped");
    let position = extract_tag(xml, "position")
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);
    let time = extract_tag(xml, "time")
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(0);
    let length = extract_tag(xml, "length")
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(0);
    let volume = extract_tag(xml, "volume")
        .and_then(|s| s.parse::<i32>().ok())
        .unwrap_or(0);

    Ok(VlcStatus {
        state: state.to_string(),
        position,
        time,
        length,
        volume,
    })
}

fn extract_tag<'a>(xml: &'a str, tag: &str) -> Option<&'a str> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = xml.find(&open)?;
    let value_start = start + open.len();
    let end = xml[value_start..].find(&close)?;
    Some(xml[value_start..value_start + end].trim())
}
