import React, { useState, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import * as XLSX from 'xlsx';

export default function UniversalRadialChart() {
  const [data, setData] = useState({ industries: [], skills: [], links: [] });
  const [activeNode, setActiveNode] = useState(null);
  const [fileName, setFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  
  const fileInputRef = useRef(null);

  const width = 1200;
  const height = 1000;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 320;

  // Xử lý file
  const processFile = (file) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const industriesSheet = wb.Sheets['industries'];
      const skillsSheet = wb.Sheets['Skills'];
      const linksSheet = wb.Sheets['Links'];

      if (!industriesSheet || !skillsSheet || !linksSheet) {
        alert("File thiếu các sheet cần thiết: industries, Skills, Links");
        return;
      }

      const industries = XLSX.utils.sheet_to_json(industriesSheet).map(d => ({
        id: d.ID || d.id,
        size: d.Size || d.size || 20
      }));
      const skills = XLSX.utils.sheet_to_json(skillsSheet).map(d => d['Skill Name'] || d.skill);
      const links = XLSX.utils.sheet_to_json(linksSheet).map(d => [d.Industry || d.industry, d.Skill || d.skill]);

      setData({ industries, skills, links });
    };
    reader.readAsBinaryString(file);
  };

  // Logic vẽ D3
  const { industryNodes, skillNodes, allLinks } = useMemo(() => {
    if (data.industries.length === 0) return { industryNodes: [], skillNodes: [], allLinks: [] };
    const iNodes = data.industries.map((d, i) => {
      const startAngle = (120 * Math.PI) / 180;
      const endAngle = (240 * Math.PI) / 180;
      const angle = startAngle + (i / Math.max(1, data.industries.length - 1)) * (endAngle - startAngle);
      return { ...d, angle, x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
    });
    const linkCounts = {};
    data.links.forEach(l => { linkCounts[l[1]] = (linkCounts[l[1]] || 0) + 1; });
    const sNodes = data.skills.map((d, i) => {
      const angle = (-Math.PI / 2.1) + (i / Math.max(1, data.skills.length - 1)) * Math.PI;
      const count = linkCounts[d] || 0;
      const size = 4 + (count * 1.5);
      return { id: d, angle, x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle), size };
    });
    return { industryNodes: iNodes, skillNodes: sNodes, allLinks: data.links };
  }, [data, centerX, centerY, radius]);

  const getNode = (id) => [...industryNodes, ...skillNodes].find(n => n.id === id);

  const createPath = (source, target) => {
    if (!source || !target) return "";
    const line = d3.line().curve(d3.curveBasis);
    const midX = (source.x + target.x) / 2;
    const midY = (source.y + target.y) / 2;
    const controlX = midX + (centerX - midX) * 0.6;
    const controlY = midY + (centerY - midY) * 0.6;
    return line([[source.x, source.y], [controlX, controlY], [target.x, target.y]]);
  };

  return (
    <div className="min-h-screen bg-[#f3f4f6] flex flex-col items-center justify-center p-8 font-sans">
      
      {/* KHỐI CHỌN FILE TỐI GIẢN - CĂN GIỮA */}
      <div className="w-full max-w-xl mb-12 text-center">
        <h1 className="text-3xl font-bold text-gray-800 mb-6">Skill Network Mapper</h1>
        
        <div 
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); processFile(e.dataTransfer.files[0]); }}
          onClick={() => fileInputRef.current.click()}
          className={`cursor-pointer bg-white rounded-2xl border-2 border-dashed p-12 transition-all duration-300
            ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400 shadow-sm hover:shadow-md'}`}
        >
          <input 
            type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls"
            onChange={(e) => processFile(e.target.files[0])}
          />

          <div className="space-y-4">
            <p className="text-xl font-medium text-gray-600">
              {fileName ? <span className="text-blue-600">{fileName}</span> : "Kéo thả file Excel vào đây hoặc nhấp để chọn"}
            </p>
            <p className="text-sm text-gray-400">Định dạng hỗ trợ: .xlsx, .xls</p>
            
            <div className="inline-block px-8 py-3 bg-gray-800 text-white rounded-lg font-semibold uppercase tracking-wider text-xs mt-4">
              Chọn File
            </div>
          </div>
        </div>
      </div>

      {/* KHỐI SƠ ĐỒ - CĂN GIỮA */}
      {data.industries.length > 0 ? (
        <div className="bg-white rounded-3xl shadow-2xl p-10 border border-gray-100 flex items-center justify-center">
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="max-w-full h-auto">
            <circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#f3f4f6" strokeDasharray="10,10" />
            
            {/* Links */}
            <g>
              {allLinks.map((link, i) => {
                const s = getNode(link[0]);
                const t = getNode(link[1]);
                const isActive = activeNode === link[0] || activeNode === link[1];
                return (
                  <path
                    key={i}
                    d={createPath(s, t)}
                    fill="none"
                    stroke="#ff3d1b"
                    strokeWidth={isActive ? 4 : 1.5}
                    opacity={!activeNode ? 0.75 : isActive ? 1 : 0.1}
                    className="transition-all duration-300"
                  />
                );
              })}
            </g>

            {/* Industry Nodes */}
            {industryNodes.map((node, i) => (
              <g key={i} onMouseEnter={() => setActiveNode(node.id)} onMouseLeave={() => setActiveNode(null)}>
                <circle cx={node.x} cy={node.y} r={node.size/2} fill="#ff6142" className="cursor-pointer transition-transform hover:scale-125" />
                <text 
                  x={node.x - 20} y={node.y + 6} 
                  className={`transition-all duration-300 ${activeNode === node.id ? 'fill-red-600 font-bold scale-110' : 'fill-gray-700 font-semibold'}`}
                  textAnchor="end" fontSize="14"
                  transform={`rotate(${(node.angle * 180 / Math.PI) + (node.x < centerX ? 180 : 0)}, ${node.x}, ${node.y})`}
                >
                  {node.id}
                </text>
              </g>
            ))}

            {/* Skill Nodes */}
            {skillNodes.map((node, i) => (
              <g key={i} onMouseEnter={() => setActiveNode(node.id)} onMouseLeave={() => setActiveNode(null)}>
                <circle cx={node.x} cy={node.y} r={node.size} fill="#2b8b5b" className="cursor-pointer transition-all hover:brightness-110" />
                <text 
                  x={node.x + 18} y={node.y + 5} 
                  className={`transition-all duration-300 ${activeNode === node.id ? 'fill-green-700 font-bold' : 'fill-gray-500 font-medium'}`}
                  fontSize="12"
                  transform={`rotate(${(node.angle * 180 / Math.PI)}, ${node.x}, ${node.y})`}
                >
                  {node.id}
                </text>
              </g>
            ))}
          </svg>
        </div>
      ) : (
        <div className="text-gray-300 italic text-lg py-20 border-2 border-dashed border-gray-200 w-full max-w-xl rounded-3xl text-center bg-white/50">
          Vui lòng tải lên dữ liệu để hiển thị sơ đồ mạng lưới
        </div>
      )}
    </div>
  );
}